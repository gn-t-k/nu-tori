import { env, runInDurableObject } from "cloudflare:test";
import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { reestimateRenamedDish } from "../../dish/http/testing/reestimate-renamed-dish";
import { generateRecordId } from "../../domain/record-id";
import { createRecordChangeWriter } from "../../durable-object/create-record-change-writer";
import { createRecordKindStores } from "../../durable-object/create-record-kind-stores";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { regularSubscriptionAccount } from "../../durable-object/testing/regular-subscription-account";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordPhotographedMeal } from "../../estimation/http/testing/record-photographed-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { requireRecordId } from "../../http/sync-routes/testing/require-record-id";
import { createUsualDishMealWrite } from "../http/testing/create-usual-dish-meal-write";
import { signInTestAccount } from "../../http/testing";
import {
  buildReplyContextRecords as build,
  type RecordedMeal,
} from "../../reply/durable-object/testing/build-reply-context-records";
import { insertRecordedMeal } from "../../reply/durable-object/testing/insert-recorded-meal";
import { type MealSearchQuery, type MealSearchResult, searchMeals } from "../domain/search-meals";

describe("食事の記録を探す", () => {
  describe("名前で探したとき", () => {
    let meals: RecordedMeal[];
    beforeEach(() => {
      meals = [
        build.meal(1, "2026-09-01T10:00:00Z", [curry()]),
        build.meal(2, "2026-09-05T10:00:00Z", [curry()]),
        build.meal(3, "2026-09-05T03:00:00Z", [dish("ざるそば", "そば")]),
        build.meal(4, "2026-09-06T03:00:00Z", [dish("親子丼", "鶏もも肉")]),
      ];
    });

    test("料理の名前の一部で当たり、新しい順に、食べた時刻と料理と栄養を返すこと", async () => {
      expect((await search(meals, { words: ["カレー"] })).newestMeals).toEqual([
        {
          eatenAt: "2026-09-05T19:00",
          estimation: "settled",
          dishNames: ["カレーライス"],
          unrepeatableDishNames: [],
          nutrients: {
            energyKcal: { type: "exactly", value: 700 },
            proteinG: { type: "exactly", value: 20 },
            fatG: { type: "exactly", value: 25 },
            carbohydrateG: { type: "exactly", value: 90 },
          },
        },
        expect.objectContaining({ eatenAt: "2026-09-01T19:00" }),
      ]);
    });

    test("材料の名前でも当たり、どれか1つの言葉を含めば当たること", async () => {
      expect(await foundNames(meals, { words: ["鶏もも", "そば"] })).toEqual([
        ["親子丼"],
        ["ざるそば"],
      ]);
    });

    test("当たった食事と日の数、記録のある日の数を返すこと", async () => {
      expect(await search(meals, { words: ["カレー", "ざるそば"] })).toMatchObject({
        matchedMealCount: 3,
        matchedDayCount: 2,
        recordedDayCount: 3,
      });
    });

    test("言葉が空なら、期間の食事が全部当たること", async () => {
      expect((await search(meals, {})).matchedMealCount).toBe(4);
    });

    test("英字の大文字と小文字を分けないこと", async () => {
      const blt = [build.meal(1, "2026-09-01T03:00:00Z", [dish("BLTサンド", "ベーコン")])];

      expect(await foundNames(blt, { words: ["blt"] })).toEqual([["BLTサンド"]]);
    });
  });

  test("食べた土地の日付で、期間の両端の日を含めること", async () => {
    const meals = [
      inNewYork(build.meal(1, "2026-09-01T03:59:00Z", [dish("前の日の夜食", "麺")])),
      inNewYork(build.meal(2, "2026-09-01T04:00:00Z", [dish("最初の日の夜食", "麺")])),
      inNewYork(build.meal(3, "2026-09-03T03:59:00Z", [dish("最後の日の夜食", "麺")])),
      inNewYork(build.meal(4, "2026-09-03T04:00:00Z", [dish("次の日の夜食", "麺")])),
    ];

    expect(
      await foundNames(meals, { days: { firstDay: "2026-09-01", lastDay: "2026-09-02" } }),
    ).toEqual([["最後の日の夜食"], ["最初の日の夜食"]]);
  });

  test("食事の時間帯で絞ること", async () => {
    const meals = [
      build.meal(1, "2026-09-01T03:00:00Z", [dish("昼のそば", "そば")]),
      build.meal(2, "2026-09-01T10:00:00Z", [dish("夜のそば", "そば")]),
    ];

    expect(await foundNames(meals, { slots: ["夜"] })).toEqual([["夜のそば"]]);
  });

  test("21食より多く当たったら、数は全部を数え、新しい20食を返すこと", async () => {
    const meals = Array.from({ length: 21 }, (_, day) =>
      build.meal(day + 1, `2026-09-${String(day + 1).padStart(2, "0")}T03:00:00Z`, [curry()]),
    );

    const result = await search(meals, { words: ["カレー"] });

    expect(result.matchedMealCount).toBe(21);
    expect(result.newestMeals.map(({ eatenAt }) => eatenAt)).toHaveLength(20);
    expect(result.newestMeals.at(-1)?.eatenAt).toBe("2026-09-02T12:00");
  });

  test("料理の分からない食事の数を返すこと", async () => {
    const meals = [
      { ...build.meal(1, "2026-09-01T03:00:00Z"), estimation: "awaiting" as const },
      build.meal(2, "2026-09-02T03:00:00Z", [curry()]),
    ];

    expect(await search(meals, { words: ["カレー"] })).toMatchObject({
      matchedMealCount: 1,
      mealWithoutDishesCount: 1,
    });
  });

  test("尋ねた文章よりあとに送った食事を入れないこと", async () => {
    const meals = [
      build.meal(1, "2026-09-01T03:00:00Z", [curry()], "2026-10-10T04:00:01Z"),
      build.meal(2, "2026-09-02T03:00:00Z", [curry()], "2026-10-10T04:00:00Z"),
    ];

    expect((await search(meals, {})).newestMeals.map(({ eatenAt }) => eatenAt)).toEqual([
      "2026-09-02T12:00",
    ]);
  });

  describe("料理の名前を直して、材料が替わったとき", () => {
    let accountId: string;
    let sessionToken: string;
    let dishId: string;
    let ingredientIds: string[];
    beforeEach(async () => {
      mockAppleKeysEndpointOk();
      mockExchangeAppleAuthorizationCodeOk();
      ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
      useFakeClock(Date.now() + 86_400_000);
      mockCreateEstimationProviderOk();
      await recordPhotographedMeal(sessionToken);
      await runEstimationAlarm(accountId);
      const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      dishId = requireRecordId(
        changes,
        ({ kind, record }) => kind === "dish" && record["name"] === "親子丼",
      );
      await pushSyncWrites(sessionToken, {
        writes: [updateDishWrite(dishId, { name: "かつ丼" })],
      });
      mockCreateEstimationProviderOk({
        identifiedDishes: {
          dishes: [
            {
              name: "かつ丼",
              quantity: 1,
              unit: "杯",
              ingredients: [
                {
                  name: "豚ロース肉",
                  quantity: 100,
                  unit: "g",
                  edibleGrams: 100,
                  foodCompositionQuery: "ぶた ロース",
                  nutritionLabel: undefined,
                },
              ],
            },
          ],
        },
      });
      ingredientIds = await reestimateRenamedDish(accountId, sessionToken, dishId);
    });

    test("今の料理の名前で当たり、直す前の名前では当たらないこと", async () => {
      expect(await countNamed(accountId, "かつ丼")).toBe(1);
      expect(await countNamed(accountId, "親子丼")).toBe(0);
    });

    test("今の材料の名前で当たり、替わる前の材料では当たらないこと", async () => {
      expect(await countNamed(accountId, "豚ロース肉")).toBe(1);
      expect(await countNamed(accountId, "鶏もも肉")).toBe(0);
    });

    test("いつもの料理から写した食事も、写した材料の名前で当たること", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [createUsualDishMealWrite([{ dishId, ingredientIds }])],
      });

      expect(await countNamed(accountId, "豚ロース肉")).toBe(2);
    });
  });
});

const curry = () =>
  build.dish("カレーライス", [
    build.ingredient("カレールウ", 100, {
      energy_kcal: 700,
      protein_g: 20,
      fat_g: 25,
      carbohydrate_g: 90,
    }),
  ]);

const dish = (name: string, ingredientName: string) =>
  build.dish(name, [build.ingredient(ingredientName, 100, { energy_kcal: 300 })]);

const inNewYork = (recorded: RecordedMeal): RecordedMeal => ({
  ...recorded,
  meal: { ...recorded.meal, eatenAtUtcOffsetSeconds: -4 * 60 * 60 },
});

const september = { firstDay: "2026-09-01", lastDay: "2026-09-30" };

const search = (
  meals: readonly RecordedMeal[],
  query: Partial<MealSearchQuery>,
): Promise<MealSearchResult> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), (_instance, state) => {
    const stores = createRecordKindStores(state.storage, regularSubscriptionAccount);
    for (const meal of meals) {
      insertRecordedMeal(stores, createRecordChangeWriter(state.storage), meal);
    }
    return searchMeals(
      stores,
      { days: september, words: [], slots: [], ...query },
      new Date("2026-10-10T04:00:00Z"),
    );
  });

const foundNames = async (meals: readonly RecordedMeal[], query: Partial<MealSearchQuery>) =>
  (await search(meals, query)).newestMeals.map(({ dishNames }) => dishNames);

const countNamed = (accountId: string, word: string): Promise<number> =>
  runInDurableObject(
    getAccountDurableObject(env, accountId),
    (_instance, state) =>
      searchMeals(
        createRecordKindStores(state.storage, regularSubscriptionAccount),
        { days: { firstDay: "2020-01-01", lastDay: "2099-12-31" }, words: [word], slots: [] },
        new Date(Date.now() + 86_400_000),
      ).matchedMealCount,
  );
