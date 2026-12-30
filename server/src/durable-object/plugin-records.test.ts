import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../auth/testing";
import { updateDishWrite } from "../dish/http/testing/update-dish-write";
import { addDays } from "../domain/add-days";
import { computeCalendarDayInTimeZone } from "../domain/compute-calendar-day-in-time-zone";
import { formatLocalDateTime } from "../domain/format-local-date-time";
import { generateRecordId, recordIdSchema } from "../domain/record-id";
import { mockCreateEstimationProviderOk } from "../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../estimation/http/testing/use-fake-clock";
import { enableUsageEventSending } from "../http/sync-routes/testing/enable-usage-event-sending";
import { insertWriteReceipts } from "../http/sync-routes/testing/insert-write-receipts";
import { pullSyncChanges, type PullResult } from "../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../http/testing";
import { updateIngredientWrite } from "../ingredient/http/testing/update-ingredient-write";
import { deleteMealWrite } from "../meal/http/testing/delete-meal-write";
import { mockCreateMealFeedbackProviderOk } from "../meal-feedback/durable-object/create-meal-feedback-provider/create-meal-feedback-provider.mock";
import { mockPostHogCaptureEndpointOk, readPostHogCapturedEvents } from "../observability/testing";
import { buildReadMealRequest } from "../plugin/domain/testing/build-read-meal-request";
import { createWeightRecordWrite } from "../weight-record/http/testing/create-weight-record-write";
import type { AccountDurableObject } from "./account-durable-object";
import { createLatestAppVersionStore } from "./create-latest-app-version-store";
import { createLedgerStore } from "./create-ledger-store";
import { durableObjectTables } from "./durable-object-tables";
import { getAccountDurableObject } from "./get-account-durable-object";
import { durableObjectFactory } from "./testing/durable-object-factory";

type RecordRequest = Parameters<AccountDurableObject["recordReadMeal"]>[0];
type Recorded = Awaited<ReturnType<AccountDurableObject["recordReadMeal"]>>["result"];
type WeightRecorded = Awaited<ReturnType<AccountDurableObject["recordPluginWeight"]>>["result"];
type WeightCorrected = Awaited<ReturnType<AccountDurableObject["correctPluginWeight"]>>["result"];
type Deleted = Awaited<ReturnType<AccountDurableObject["deleteReadMeal"]>>["result"];
type Today = Awaited<ReturnType<AccountDurableObject["readToday"]>>["result"];
type Changes = PullResult["changes"];

const pullChanges = async (sessionToken: string): Promise<Changes> =>
  (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes;

const recordsOf = (changes: Changes, kind: string) =>
  changes.filter((change) => change.kind === kind).map(({ record }) => record);

const succeeded = <T, E>(result: R.Result<T, E>): T => {
  if (R.isFailure(result)) {
    throw new Error("プラグインの要求が断られた", { cause: result.error });
  }
  return result.value;
};

const failureOf = <T, E>(result: R.Result<T, E>): E | undefined =>
  R.isFailure(result) ? result.error : undefined;

describe("プラグインから届いた記録", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let noon: Date;
  let recordMeal: (request?: RecordRequest) => Promise<Recorded>;
  let recordWeight: (
    overrides?: Partial<Parameters<AccountDurableObject["recordPluginWeight"]>[0]>,
  ) => Promise<WeightRecorded>;
  let correctWeight: (
    correctsWeightId: string,
    overrides?: Partial<Parameters<AccountDurableObject["correctPluginWeight"]>[0]>,
  ) => Promise<WeightCorrected>;
  let deleteMeal: (mealId: string) => Promise<Deleted>;
  let readToday: () => Promise<Today>;
  let countRows: (table: string) => Promise<number>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const today = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 1);
    noon = new Date(`${today}T12:00:00+09:00`);
    clock = useFakeClock(noon.getTime());
    const stub = getAccountDurableObject(env, accountId);
    recordMeal = async (request = buildReadMealRequest()) =>
      (await stub.recordReadMeal(request, new Date())).result;
    recordWeight = async (overrides = {}) =>
      (
        await stub.recordPluginWeight(
          {
            clientId: "client-1",
            requestId: "request-1",
            weightKilograms: 60.5,
            measuredAt: undefined,
            ...overrides,
          },
          new Date(),
        )
      ).result;
    correctWeight = async (correctsWeightId, overrides = {}) =>
      (
        await stub.correctPluginWeight(
          {
            clientId: "client-1",
            requestId: "request-2",
            weightKilograms: 60.4,
            measuredAt: undefined,
            correctsWeightId: recordIdSchema.parse(correctsWeightId),
            ...overrides,
          },
          new Date(),
        )
      ).result;
    deleteMeal = async (mealId) =>
      (
        await stub.deleteReadMeal(
          { clientId: "client-1", mealId: recordIdSchema.parse(mealId) },
          new Date(),
        )
      ).result;
    readToday = async () => (await stub.readToday(new Date())).result;
    countRows = (table) =>
      runInDurableObject(
        stub,
        (_, state) =>
          state.storage.sql.exec<{ count: number }>(`SELECT count(*) AS count FROM ${table}`).one()
            .count,
      );
  });

  describe("1日の目安がある人が、時刻を省いて2品の食事を記録したとき", () => {
    let recorded: Extract<Recorded, { type: "Success" }>["value"];
    beforeEach(async () => {
      await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
        const factory = durableObjectFactory(
          drizzle(state.storage, { schema: durableObjectTables }),
        );
        const startedOn = computeCalendarDayInTimeZone(noon, "Asia/Tokyo");
        const goal = await factory.goals.create({ startedOn });
        await factory.dailyGuides.create({
          goalId: goal.id,
          effectiveOn: startedOn,
          energyKcal: 1700,
          proteinG: 100,
          fatG: 50,
          carbohydrateG: 210,
        });
      });
      recorded = succeeded(await recordMeal());
    });

    test("成分表・表示・見立てから計算した栄養と、今日の合計と残りを返すこと", () => {
      expect(recorded).toMatchObject({
        status: "recorded",
        meal: {
          eatenAt: noon,
          dishes: [{ name: "鮭おにぎり" }, { name: "味噌汁" }],
          total: { energyKcal: 382 },
        },
        today: {
          timeZone: "Asia/Tokyo",
          meals: [{ id: recorded.meal.id, total: { energyKcal: 382 } }],
          total: { energyKcal: 382 },
          guide: { energyKcal: 1700 },
          remaining: { energyKcal: 1318 },
        },
      });
    });

    test("取りに行くと、いつもの料理と同じ形の、推定できた食事が届くこと", async () => {
      const changes = await pullChanges(sessionToken);
      expect({
        meals: recordsOf(changes, "meal"),
        statuses: recordsOf(changes, "meal_estimation_status"),
      }).toEqual({
        meals: [
          {
            id: recorded.meal.id,
            eatenAt: noon.getTime(),
            eatenAtUtcOffsetSeconds: 32_400,
            sentAt: noon.getTime(),
            sentTimeZone: "Asia/Tokyo",
            entryMethod: "usual_dish",
            photos: [],
          },
        ],
        statuses: [{ mealId: recorded.meal.id, status: "estimated" }],
      });
    });

    test("取りに行くと、料理と材料が、量と栄養の出どころつきで届くこと", async () => {
      const changes = await pullChanges(sessionToken);
      expect({
        dishes: recordsOf(changes, "dish"),
        ingredients: recordsOf(changes, "ingredient"),
      }).toMatchObject({
        dishes: [
          { name: "鮭おにぎり", positionInMeal: 0, quantity: 2, unit: "個" },
          { name: "味噌汁", positionInMeal: 1, quantity: 1, unit: "杯" },
        ],
        ingredients: [
          {
            name: "ご飯",
            quantity: 200,
            unit: "g",
            nutrientSource: { type: "food_composition", foodNumber: "01088" },
          },
          {
            name: "鮭フレーク",
            quantity: 20,
            unit: "g",
            nutrientSource: { type: "nutrition_label", labelBasisGrams: 10 },
          },
          { name: "味噌汁", quantity: 150, unit: "g", nutrientSource: { type: "estimated" } },
        ],
      });
    });

    test("推定の予定を作らないこと", async () => {
      expect(await countRows("estimation_schedules")).toBe(0);
    });

    test("要求の控えに、端末の状態とタイムゾーンを書かないこと", async () => {
      expect([
        await countRows("sync_plugin_request_logs"),
        await countRows("sync_device_request_logs"),
        await countRows("sync_request_time_zones"),
      ]).toEqual([1, 0, 0]);
    });

    describe("時刻を省いた同じ要求を、1分あとにやり直したとき", () => {
      let retried: typeof recorded;
      beforeEach(async () => {
        clock.advance(60_000);
        retried = succeeded(await recordMeal());
      });

      test("記録してあると、前と同じ食事を返すこと", () => {
        expect(retried).toMatchObject({ status: "already_recorded", meal: recorded.meal });
      });

      test("食事も料理も材料も増えないこと", async () => {
        expect([
          await countRows("meals"),
          await countRows("dishes"),
          await countRows("ingredients"),
        ]).toEqual([1, 2, 3]);
      });
    });

    describe("時刻を省いた同じ要求が、次の日に届いたとき", () => {
      beforeEach(async () => {
        clock.advance(86_400_000);
        succeeded(await recordMeal());
      });

      test("次の日の食事として記録すること", async () => {
        expect(await countRows("meals")).toBe(2);
      });
    });

    describe("同じ requestId で、中身の違う食事が届いたとき", () => {
      beforeEach(async () => {
        succeeded(
          await recordMeal(
            buildReadMealRequest({ dishes: buildReadMealRequest().dishes.slice(1) }),
          ),
        );
      });

      test("2つ目の食事として記録すること", async () => {
        expect(await countRows("meals")).toBe(2);
      });
    });

    describe("同じ requestId と中身が、別の相手のアプリから届いたとき", () => {
      beforeEach(async () => {
        succeeded(await recordMeal(buildReadMealRequest({ clientId: "client-2" })));
      });

      test("2つ目の食事として記録すること", async () => {
        expect(await countRows("meals")).toBe(2);
      });
    });

    describe("その食事を消したとき", () => {
      let deleted: Deleted;
      beforeEach(async () => {
        deleted = await deleteMeal(recorded.meal.id);
      });

      test("消したことと、その食事を除いた今日の状況を返すこと", () => {
        expect(succeeded(deleted)).toMatchObject({
          status: "deleted",
          today: { meals: [], total: { energyKcal: 0 }, remaining: { energyKcal: 1700 } },
        });
      });

      test("取りに行くと、食事・料理・材料が消えていること", async () => {
        const kinds = new Set((await pullChanges(sessionToken)).map(({ kind }) => kind));
        expect(
          [...kinds].filter((kind) => /^(meal|dish|ingredient)(_deletion)?$/.test(kind)),
        ).toEqual(
          expect.arrayContaining(["meal_deletion", "dish_deletion", "ingredient_deletion"]),
        );
        expect([kinds.has("meal"), kinds.has("dish"), kinds.has("ingredient")]).toEqual([
          false,
          false,
          false,
        ]);
      });

      test("読み取った料理と材料の行が残らないこと", async () => {
        expect([
          await countRows("dish_initial_quantities"),
          await countRows("initial_ingredients"),
        ]).toEqual([0, 0]);
      });

      test("もう一度消すと、消してあると返すこと", async () => {
        expect(succeeded(await deleteMeal(recorded.meal.id)).status).toBe("already_deleted");
      });

      test("記録の要求をやり直すと、消してあると断り、食事を作らないこと", async () => {
        expect(failureOf(await recordMeal())?.name).toBe("PluginRecordAlreadyDeletedError");
        expect(await countRows("meals")).toBe(0);
      });
    });

    describe("アプリで料理の名前を直したとき", () => {
      beforeEach(async () => {
        const dish = recordsOf(await pullChanges(sessionToken), "dish")[0];
        await pushSyncWrites(sessionToken, {
          writes: [updateDishWrite(String(dish?.["id"]), { name: "親子丼" })],
        });
        await runEstimationAlarm(accountId);
      });

      test("料理を推定し直し、前の材料を置き換えること", async () => {
        const changes = await pullChanges(sessionToken);
        expect(recordsOf(changes, "ingredient").map((record) => record?.["name"])).not.toContain(
          "鮭フレーク",
        );
        expect(recordsOf(changes, "dish").map((record) => record?.["name"])).toContain("親子丼");
      });
    });
  });

  describe("時刻を書いて、前の日の食事を記録したとき", () => {
    let recorded: Extract<Recorded, { type: "Success" }>["value"];
    let yesterday: Date;
    beforeEach(async () => {
      yesterday = new Date(noon.getTime() - 86_400_000);
      recorded = succeeded(
        await recordMeal(buildReadMealRequest({ eatenAt: formatLocalDateTime(yesterday, 32_400) })),
      );
    });

    test("記録した食事は書いた時刻で返し、今日の食事に入れないこと", () => {
      expect(recorded).toMatchObject({
        meal: { eatenAt: yesterday, total: { energyKcal: 382 } },
        today: { meals: [] },
      });
    });
  });

  describe("無い食品番号と、範囲の外の量と、ありえない栄養が混じる食事が届いたとき", () => {
    let result: Recorded;
    beforeEach(async () => {
      result = await recordMeal(
        buildReadMealRequest({
          dishes: [
            {
              name: "定食",
              quantity: 0,
              unit: "人前",
              ingredients: [
                {
                  name: "ご飯",
                  grams: 150,
                  source: { type: "food_composition", foodNumber: "99999" },
                },
                {
                  name: "塩",
                  grams: -1,
                  source: { type: "food_composition", foodNumber: "17012" },
                },
                {
                  name: "からあげ",
                  grams: 100,
                  source: {
                    type: "nutrition_label",
                    basisGrams: 100,
                    nutrients: { energy_kcal: 30_000, protein_g: 20 },
                  },
                },
              ],
            },
          ],
        }),
      );
    });

    test("どの料理のどの材料の何が受け付けられないかを、全部返すこと", () => {
      expect(failureOf(result)).toMatchObject({
        name: "ReadMealUnacceptableError",
        problems: [
          { type: "dish_quantity_out_of_range", dishIndex: 0, dishName: "定食" },
          {
            type: "food_number_not_found",
            foodNumber: "99999",
            dishIndex: 0,
            dishName: "定食",
            ingredientIndex: 0,
            ingredientName: "ご飯",
          },
          { type: "ingredient_grams_out_of_range", ingredientIndex: 1, ingredientName: "塩" },
          { type: "nutrients_impossible", nutrients: ["energy_kcal"], ingredientIndex: 2 },
        ],
      });
    });

    test("何も残らないこと", async () => {
      expect([
        await countRows("meals"),
        await countRows("dishes"),
        await countRows("ingredients"),
        await countRows("sync_request_logs"),
      ]).toEqual([0, 0, 0, 0]);
    });
  });

  describe("材料の量か、表示の基準の量が 10,000 g を超える食事が届いたとき", () => {
    let result: Recorded;
    beforeEach(async () => {
      const oil = { energy_kcal: 9, protein_g: 0, fat_g: 1, carbohydrate_g: 0 };
      result = await recordMeal(
        buildReadMealRequest({
          dishes: [
            {
              name: "油",
              quantity: 1,
              unit: "杯",
              ingredients: [
                {
                  name: "油",
                  grams: 1e308,
                  source: { type: "nutrition_label", basisGrams: 1, nutrients: oil },
                },
                {
                  name: "油",
                  grams: 10_000,
                  source: { type: "nutrition_label", basisGrams: 10_001, nutrients: oil },
                },
              ],
            },
          ],
        }),
      );
    });

    test("どの量が受け付けられないかを返し、残さないこと", async () => {
      expect(failureOf(result)).toMatchObject({
        problems: [
          { type: "ingredient_grams_out_of_range", ingredientIndex: 0 },
          { type: "label_basis_grams_out_of_range", ingredientIndex: 1 },
        ],
      });
      expect(await countRows("meals")).toBe(0);
    });
  });

  describe("料理の無い食事が、範囲の外の時刻で届いたとき", () => {
    let result: Recorded;
    beforeEach(async () => {
      result = await recordMeal(buildReadMealRequest({ eatenAt: "1970-01-01T09:00", dishes: [] }));
    });

    test("時刻と料理の数の両方を返すこと", () => {
      expect(failureOf(result)).toMatchObject({
        problems: [
          { type: "eaten_at_unacceptable", problem: { type: "unacceptable" } },
          { type: "dish_count_out_of_range" },
        ],
      });
    });
  });

  describe("材料が 51 個の料理が届いたとき", () => {
    let result: Recorded;
    beforeEach(async () => {
      const salt = {
        name: "塩",
        grams: 1,
        source: { type: "food_composition", foodNumber: "17012" },
      } as const;
      result = await recordMeal(
        buildReadMealRequest({
          dishes: [
            {
              name: "塩",
              quantity: 1,
              unit: "皿",
              ingredients: Array.from({ length: 51 }, () => salt),
            },
          ],
        }),
      );
    });

    test("材料の数が範囲の外と返すこと", () => {
      expect(failureOf(result)).toMatchObject({
        problems: [{ type: "ingredient_count_out_of_range", dishIndex: 0 }],
      });
    });
  });

  describe("アプリで撮った食事があるとき", () => {
    let photoMealId: string;
    beforeEach(async () => {
      await recordEstimatedMeal(accountId, sessionToken);
      photoMealId = String(recordsOf(await pullChanges(sessionToken), "meal")[0]?.["id"]);
    });

    test("プラグインから消すと断り、食事が残ること", async () => {
      expect(failureOf(await deleteMeal(photoMealId))?.name).toBe("MealNotReadByPluginError");
      expect(await countRows("meals")).toBe(1);
    });

    test("今日の状況に入ること", async () => {
      expect((await readToday()).meals.map(({ id }) => id)).toEqual([photoMealId]);
    });
  });

  describe("無い食事を消したとき", () => {
    test("食事が無いと断ること", async () => {
      expect(failureOf(await deleteMeal(generateRecordId()))?.name).toBe("MealNotFoundError");
    });
  });

  describe("アプリを使っている人の食事と体重がプラグインから届いたとき", () => {
    let deviceRequestedAt: Date;
    beforeEach(async () => {
      deviceRequestedAt = new Date();
      await pushSyncWrites(sessionToken, {
        writes: [],
        clientState: { appVersion: "1.4.0", timeZone: "America/Los_Angeles" },
      });
      clock.advance(60_000);
      succeeded(await recordMeal());
      succeeded(await recordWeight());
    });

    test("使っているアプリの版と、前の端末の要求の時刻が変わらないこと", async () => {
      expect(
        await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => ({
          appVersion: createLatestAppVersionStore(drizzle(state.storage)).find(),
          receivedAt: createLedgerStore(state.storage).findLatestDeviceRequestReceivedAt(),
        })),
      ).toEqual({ appVersion: "1.4.0", receivedAt: deviceRequestedAt });
    });

    test("最後に受け取った端末のタイムゾーンで記録し、そのあとも同じタイムゾーンを使うこと", async () => {
      const meal = recordsOf(await pullChanges(sessionToken), "meal")[0];
      expect(meal?.["sentTimeZone"]).toBe("America/Los_Angeles");
    });

    test("相手のアプリの ID を要求の記録に残すこと", async () => {
      expect(await countRows("sync_plugin_request_logs WHERE oauth_client_id = 'client-1'")).toBe(
        2,
      );
    });
  });

  describe("端末の要求が1度も無い人が、目標を決めた2週あとに今日の状況を読んだとき", () => {
    beforeEach(async () => {
      await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
        const factory = durableObjectFactory(
          drizzle(state.storage, { schema: durableObjectTables }),
        );
        const startedOn = computeCalendarDayInTimeZone(noon, "Asia/Tokyo");
        await factory.goals.create({ startedOn });
        const estimate = await factory.expenditureEstimates.create({ effectiveOn: startedOn });
        await factory.initialExpenditureEstimates.create({
          expenditureEstimateId: estimate.id,
          source: "back_calculated",
        });
      });
      clock.advance(14 * 86_400_000);
      await readToday();
    });

    test("週の見直しを進めること", async () => {
      expect(await countRows("weekly_reviews")).toBeGreaterThan(0);
    });
  });

  describe("食後のフィードバックを表示できる版の人の食事がプラグインから届いたとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderOk();
      await pushSyncWrites(sessionToken, { writes: [], clientState: { appVersion: "1.4.0" } });
      succeeded(await recordMeal());
      await runEstimationAlarm(accountId);
    });

    test("食後のフィードバックを作らないこと", () => {
      expect(writeFeedback).not.toHaveBeenCalled();
    });
  });

  describe("利用状況を送る人が、プラグインの食事の材料の量をアプリで直したとき", () => {
    let fetchSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      await enableUsageEventSending(accountId);
      fetchSpy = mockPostHogCaptureEndpointOk();
      succeeded(await recordMeal());
      const ingredient = recordsOf(await pullChanges(sessionToken), "ingredient")[0];
      await pushSyncWrites(sessionToken, {
        writes: [updateIngredientWrite(String(ingredient?.["id"]), 100)],
      });
    });

    test("受け取った入口も、直した量の入口も、写真と分けて送ること", () => {
      expect(readPostHogCapturedEvents(fetchSpy)).toMatchObject([
        { event: "meal_received", properties: { entry_method: "plugin", dish_count: 2 } },
        { event: "estimated_quantity_corrected", properties: { meal_input: "plugin" } },
      ]);
    });
  });

  describe("体重を、時刻を省いて記録したとき", () => {
    let recorded: WeightRecorded;
    beforeEach(async () => {
      recorded = await recordWeight();
    });

    test("最後の体重として返すこと", () => {
      expect(succeeded(recorded)).toMatchObject({
        status: "recorded",
        today: { latestWeight: { weightKilograms: 60.5, measuredAt: noon } },
      });
    });

    test("取りに行くと、手で記録した体重と同じ形で届くこと", async () => {
      expect(recordsOf(await pullChanges(sessionToken), "weight_record")).toMatchObject([
        { weightKg: 60.5, measuredAt: noon.getTime(), timeZone: "Asia/Tokyo", version: 1 },
      ]);
    });

    test("1分あとにやり直しても増えず、別の値なら増えること", async () => {
      clock.advance(60_000);
      expect(succeeded(await recordWeight()).status).toBe("already_recorded");
      expect(await countRows("weight_records")).toBe(1);
      expect(succeeded(await recordWeight({ weightKilograms: 60.4 })).status).toBe("recorded");
      expect(await countRows("weight_records")).toBe(2);
    });
  });

  describe("70 kg と打ち間違えた体重があるとき", () => {
    let weightId: string;
    beforeEach(async () => {
      ({ weightId } = succeeded(await recordWeight({ weightKilograms: 70 })));
      clock.advance(60_000);
    });

    test("直すと、測った時刻と ID を変えずに値が変わり、その日の体重の傾向も直ること", async () => {
      expect(succeeded(await correctWeight(weightId))).toMatchObject({
        status: "recorded",
        weightId,
        today: { latestWeight: { weightKilograms: 60.4, measuredAt: noon } },
      });
      const changes = await pullChanges(sessionToken);
      expect({
        weights: recordsOf(changes, "weight_record"),
        trend: recordsOf(changes, "weight_trend").at(-1),
      }).toMatchObject({
        weights: [{ id: weightId, weightKg: 60.4, measuredAt: noon.getTime(), version: 2 }],
        trend: { days: [{ trendKg: 60.4 }] },
      });
    });

    test("日時を書いて直すと、測った時刻も変わること", async () => {
      const measuredAt = new Date(noon.getTime() - 3_600_000);
      const corrected = await correctWeight(weightId, {
        measuredAt: formatLocalDateTime(measuredAt, 32_400),
      });
      expect(succeeded(corrected).today.latestWeight).toEqual({
        weightKilograms: 60.4,
        measuredAt,
      });
    });

    test("同じ直しをやり直すと、記録済みと返し、あとの直しを上書きしないこと", async () => {
      succeeded(await correctWeight(weightId));
      succeeded(await correctWeight(weightId, { requestId: "request-3", weightKilograms: 60.2 }));
      expect(succeeded(await correctWeight(weightId))).toMatchObject({
        status: "already_recorded",
        today: { latestWeight: { weightKilograms: 60.2 } },
      });
    });

    test("範囲の外の体重には直さず、前の値を残すこと", async () => {
      expect(failureOf(await correctWeight(weightId, { weightKilograms: 605 }))).toMatchObject({
        problem: { type: "weight_out_of_range" },
      });
      expect((await readToday()).latestWeight?.weightKilograms).toBe(70);
    });
  });

  describe("アプリで記録した体重を、プラグインから直そうとしたとき", () => {
    let result: WeightCorrected;
    beforeEach(async () => {
      const write = createWeightRecordWrite({ weightRecord: { weightKg: 70 } });
      await pushSyncWrites(sessionToken, { writes: [write] });
      result = await correctWeight(String(write.weightRecord["id"]));
    });

    test("断り、値を変えないこと", async () => {
      expect(failureOf(result)).toMatchObject({ reason: "not_recorded_by_plugin" });
      expect((await readToday()).latestWeight?.weightKilograms).toBe(70);
    });
  });

  describe("使い始めた日より前に測った体重を直そうとしたとき", () => {
    test("直せないと断ること", async () => {
      const { weightId } = succeeded(await recordWeight({ measuredAt: "2026-01-02T08:15" }));
      expect(failureOf(await correctWeight(weightId))).toMatchObject({
        reason: "before_started_on",
      });
    });
  });

  describe("無い体重を直そうとしたとき", () => {
    test("体重が無いと断ること", async () => {
      expect(failureOf(await correctWeight(generateRecordId()))).toMatchObject({
        reason: "not_found",
      });
    });
  });

  describe("今から 11 分先の食事と体重が届いたとき", () => {
    let meal: Recorded;
    let weight: WeightRecorded;
    beforeEach(async () => {
      const inElevenMinutes = formatLocalDateTime(new Date(noon.getTime() + 660_000), 32_400);
      meal = await recordMeal(buildReadMealRequest({ eatenAt: inElevenMinutes }));
      weight = await recordWeight({ measuredAt: inElevenMinutes });
    });

    test("今の日時を添えて断り、残さないこと", async () => {
      const localNow = formatLocalDateTime(noon, 32_400);
      expect([failureOf(meal), failureOf(weight)]).toMatchObject([
        {
          problems: [{ type: "eaten_at_unacceptable", problem: { type: "in_future", localNow } }],
        },
        {
          problem: {
            type: "measured_at_unacceptable",
            measuredAt: { type: "in_future", localNow },
          },
        },
      ]);
      expect([await countRows("meals"), await countRows("weight_records")]).toEqual([0, 0]);
    });
  });

  describe("今から 10 分先の食事と体重が届いたとき", () => {
    let statuses: string[];
    beforeEach(async () => {
      const inTenMinutes = formatLocalDateTime(new Date(noon.getTime() + 600_000), 32_400);
      statuses = [
        succeeded(await recordMeal(buildReadMealRequest({ eatenAt: inTenMinutes }))).status,
        succeeded(await recordWeight({ measuredAt: inTenMinutes })).status,
      ];
    });

    test("時計のずれとみなして記録すること", () => {
      expect(statuses).toEqual(["recorded", "recorded"]);
    });
  });

  describe("直近 24 時間の書き込みの数が上限に届いているとき", () => {
    beforeEach(async () => {
      succeeded(await recordMeal());
      succeeded(await recordWeight());
      await insertWriteReceipts(accountId, { count: 30_000, receivedAt: Date.now() });
    });

    test("やり直しには記録済みと返し、新しい記録は断ること", async () => {
      expect([
        succeeded(await recordMeal()).status,
        succeeded(await recordWeight()).status,
        failureOf(await recordWeight({ weightKilograms: 60.4 }))?.name,
      ]).toEqual(["already_recorded", "already_recorded", "SyncWriteAllowanceExhaustedError"]);
    });
  });

  describe("時差を付けた日時の体重が届いたとき", () => {
    let result: WeightRecorded;
    beforeEach(async () => {
      result = await recordWeight({ measuredAt: "2026-12-30T08:15:00Z" });
    });

    test("日時を受け付けないと断り、記録しないこと", async () => {
      expect(failureOf(result)).toMatchObject({
        problem: { type: "measured_at_unacceptable", measuredAt: { type: "unacceptable" } },
      });
      expect(await countRows("weight_records")).toBe(0);
    });
  });

  describe("範囲の外の体重が届いたとき", () => {
    let result: WeightRecorded;
    beforeEach(async () => {
      result = await recordWeight({ weightKilograms: 605 });
    });

    test("体重が範囲の外と断り、記録しないこと", async () => {
      expect(failureOf(result)).toMatchObject({ problem: { type: "weight_out_of_range" } });
      expect(await countRows("weight_records")).toBe(0);
    });
  });

  describe("プラグインの食事をアプリから消したあとに、記録の要求をやり直したとき", () => {
    let retried: Recorded;
    beforeEach(async () => {
      const { meal } = succeeded(await recordMeal());
      await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(meal.id)] });
      retried = await recordMeal();
    });

    test("消してあると断ること", () => {
      expect(failureOf(retried)?.name).toBe("PluginRecordAlreadyDeletedError");
    });
  });
});
