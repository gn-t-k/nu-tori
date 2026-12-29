import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { estimateDishIngredientWrite } from "../../dish/http/testing/estimate-dish-ingredient-write";
import { pullDishContents } from "../../dish/http/testing/pull-dish-contents";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { generateRecordId, recordIdSchema } from "../../domain/record-id";
import { createRecordKindStores } from "../../durable-object/create-record-kind-stores";
import { readRecordedEnergyIntakes } from "../../expenditure-estimate/domain/read-recorded-energy-intakes";
import { readMealFeedbackSource } from "../../meal-feedback/domain/read-meal-feedback-source";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { deleteIngredientWrite } from "../../ingredient/http/testing/delete-ingredient-write";
import { enterIngredientWrite } from "../../ingredient/http/testing/enter-ingredient-write";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { markTestUser } from "../../subscription-status/http/testing/mark-test-user";
import { placeFreeTrialLastDay } from "../../subscription-status/http/testing/place-free-trial-last-day";
import {
  mockCreateEstimationProviderError,
  mockCreateEstimationProviderOk,
} from "../durable-object/create-estimation-provider/create-estimation-provider.mock";
import { insertCountedEstimations } from "./testing/insert-counted-estimations";
import { readIdentifyDishesRequests } from "./testing/read-identify-dishes-requests";
import { recordEstimatedMeal } from "./testing/record-estimated-meal";
import { runEstimationAlarm } from "./testing/run-estimation-alarm";
import { useFakeClock } from "./testing/use-fake-clock";
import { waitForEstimationAttempts } from "./testing/wait-for-estimation-attempts";

describe("名前と量から材料を足す推定", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let provider: ReturnType<typeof mockCreateEstimationProviderOk>;
  let dishId: string;
  let chickenId: string;
  let riceId: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
    provider = mockCreateEstimationProviderOk();
    const estimated = await recordEstimatedMeal(accountId, sessionToken);
    dishId = estimated.dishId("親子丼");
    chickenId = estimated.ingredientId("鶏もも肉");
    riceId = estimated.ingredientId("ご飯");
    clock.advance(1000);
  });

  const push = async (write: unknown) => {
    const { results } = await (
      await pushSyncWrites(sessionToken, { writes: [write] })
    ).json<PushResults>();
    const [result] = results;
    if (result === undefined) {
      throw new Error("送った書き込みの結果が無い");
    }
    return result;
  };
  const pushApplied = async (write: unknown) => {
    const result = await push(write);
    if (result.result !== "applied") {
      throw new Error(`書き込みが当たらなかった: ${JSON.stringify(result)}`);
    }
  };
  const readContents = async () => {
    const { dish, ingredients, status } = await pullDishContents(sessionToken, dishId);
    return { version: dish?.["version"], names: ingredients.map(({ name }) => name), status };
  };
  const readAdditionSchedules = () =>
    readRows(accountId, "SELECT name, amount FROM dish_ingredient_addition_schedules");

  const readCounted = () =>
    runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
      const stores = createRecordKindStores(state.storage, {
        isTestUser: false,
        billingStartedOn: "2026-01-01",
      });
      const mealId = stores.dish.find(recordIdSchema.parse(dishId))?.mealId;
      const meal = mealId === undefined ? undefined : stores.meal.find(mealId);
      if (meal === undefined) {
        throw new Error("料理の食事が無い");
      }
      return {
        recordedIntakes: readRecordedEnergyIntakes(stores, new Date(0)),
        feedbackNutritions: readMealFeedbackSource(stores, meal, new Date())
          .day.meals.flatMap(({ dishes }) => dishes ?? [])
          .filter(({ name }) => name === "謎の料理")
          .map(({ nutrition }) => nutrition),
      };
    });

  describe("量を書いて足す書き込みを送ったとき", () => {
    beforeEach(async () => {
      await pushApplied(estimateDishIngredientWrite(dishId, { name: "ゆで卵", amount: "1個" }));
    });

    test("ほかの材料を残したまま、足している材料の名前を、推定中の状態に添えて届けること", async () => {
      expect(await readContents()).toEqual({
        version: 1,
        names: ["鶏もも肉", "ご飯"],
        status: {
          dishId,
          status: "estimating",
          ingredientAddition: { name: "ゆで卵", failed: false },
        },
      });
    });

    test("待っているあいだの、材料を足す・消す・直すと名前の直しを、推定を待っているとして受け付けないこと", async () => {
      const results = [
        await push(estimateDishIngredientWrite(dishId)),
        await push(enterIngredientWrite(dishId)),
        await push(deleteIngredientWrite(chickenId)),
        await push(updateIngredientWrite(chickenId, 100)),
        await push(updateDishWrite(dishId, { name: "カツ丼" })),
      ];
      expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual(
        results.map(() => "awaiting_estimation"),
      );
    });

    describe("推定できたとき", () => {
      beforeEach(async () => {
        await runEstimationAlarm(accountId);
      });

      test("写真を渡さず、料理の名前と、書いた名前と量を渡すこと", () => {
        expect(readIdentifyDishesRequests(provider).at(-1)).toEqual({
          photos: [],
          personalNotes: [],
          target: {
            type: "ingredient",
            ingredient: { dishName: "親子丼", name: "ゆで卵", amount: "1個" },
          },
        });
      });

      test("もとの材料を代えずに最後に1つ足し、料理の版を上げ、推定できたの状態に戻すこと", async () => {
        expect(await readContents()).toEqual({
          version: 2,
          names: ["鶏もも肉", "ご飯", "ゆで卵"],
          status: { dishId, status: "estimated" },
        });
      });

      test("足した材料を、使う人が量を決めた材料として届けること", async () => {
        const { ingredients } = await pullDishContents(sessionToken, dishId);
        expect(ingredients.at(-1)).toMatchObject({
          name: "ゆで卵",
          quantity: 1,
          unit: "個",
          quantitySource: "corrected",
          edibleGramsPerUnit: 50,
          positionInDish: 2,
          nutrientSource: { type: "food_composition" },
          addedByUser: true,
        });
      });

      test("その日の推定の回数に数えること", async () => {
        expect(await readRows(accountId, "SELECT id FROM estimations")).toHaveLength(2);
      });

      test("足した材料を消すと、書いた名前と量がどこにも残らないこと", async () => {
        const { ingredients } = await pullDishContents(sessionToken, dishId);
        await pushApplied(deleteIngredientWrite(String(ingredients.at(-1)?.["id"])));
        expect({
          contents: await readContents(),
          schedules: await readAdditionSchedules(),
          ingredients: await readRows(
            accountId,
            "SELECT id FROM ingredients WHERE name = 'ゆで卵'",
          ),
        }).toEqual({
          contents: {
            version: 3,
            names: ["鶏もも肉", "ご飯"],
            status: { dishId, status: "estimated" },
          },
          schedules: [],
          ingredients: [],
        });
      });

      test("続けて別の材料を足せること", async () => {
        clock.advance(1000);
        await pushApplied(estimateDishIngredientWrite(dishId, { name: "三つ葉" }));
        await runEstimationAlarm(accountId);
        const { version, names } = await readContents();
        expect({ version, names }).toEqual({
          version: 3,
          names: ["鶏もも肉", "ご飯", "ゆで卵", "三つ葉"],
        });
      });
    });

    describe("推定を待っているあいだに料理を消したとき", () => {
      beforeEach(async () => {
        await pushApplied(deleteDishWrite(dishId));
        await runEstimationAlarm(accountId);
      });

      test("推定せず、書いた名前と量を残さないこと", async () => {
        expect({
          requestCount: readIdentifyDishesRequests(provider).length,
          schedules: await readAdditionSchedules(),
        }).toEqual({ requestCount: 1, schedules: [] });
      });
    });
  });

  describe("量を書かずに足したとき", () => {
    beforeEach(async () => {
      await pushApplied(estimateDishIngredientWrite(dishId, { name: "オリーブオイル" }));
      await runEstimationAlarm(accountId);
    });

    test("足した材料の量を、推定した量として届けること", async () => {
      const { ingredients } = await pullDishContents(sessionToken, dishId);
      expect(ingredients.at(-1)).toMatchObject({
        name: "オリーブオイル",
        quantitySource: "estimated",
        addedByUser: true,
      });
    });
  });

  describe("足す材料が食べ物と分からなかったとき", () => {
    beforeEach(async () => {
      mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
      await pushApplied(estimateDishIngredientWrite(dishId, { name: "aaaa" }));
      await runEstimationAlarm(accountId);
    });

    test("もとの材料と版を変えず、推定できなかった材料の名前を、推定できたの状態に添えて届けること", async () => {
      expect(await readContents()).toEqual({
        version: 1,
        names: ["鶏もも肉", "ご飯"],
        status: {
          dishId,
          status: "estimated",
          ingredientAddition: { name: "aaaa", failed: true },
        },
      });
    });

    describe("そのあと数字を入れて足したとき", () => {
      let enteredId: string;
      beforeEach(async () => {
        clock.advance(1000);
        const enter = enterIngredientWrite(dishId);
        enteredId = enter.ingredientId;
        await pushApplied(enter);
      });

      test("推定できなかった知らせが消えること", async () => {
        expect((await readContents()).status).toEqual({ dishId, status: "estimated" });
      });

      test("足した材料を消しても、消えた知らせが戻らないこと", async () => {
        await pushApplied(deleteIngredientWrite(enteredId));
        expect((await readContents()).status).toEqual({ dishId, status: "estimated" });
      });
    });

    describe("そのあと別の材料を足して推定できたとき", () => {
      beforeEach(async () => {
        mockCreateEstimationProviderOk();
        clock.advance(1000);
        await pushApplied(estimateDishIngredientWrite(dishId));
        await runEstimationAlarm(accountId);
      });

      test("推定できなかった材料の名前を残さず、推定できたの状態にすること", async () => {
        expect({
          contents: await readContents(),
          schedules: await readAdditionSchedules(),
        }).toEqual({
          contents: {
            version: 2,
            names: ["鶏もも肉", "ご飯", "ゆで卵"],
            status: { dishId, status: "estimated" },
          },
          schedules: [],
        });
      });
    });
  });

  describe("足す推定を提供元が 400 で断ったとき", () => {
    beforeEach(async () => {
      mockCreateEstimationProviderError(
        new LlmCallBadRequestError({ errorType: "invalid_request_error" }),
      );
      await pushApplied(estimateDishIngredientWrite(dishId));
      await runEstimationAlarm(accountId);
    });

    test("もとの材料と版を変えず、推定できなかったことを届けること", async () => {
      expect(await readContents()).toEqual({
        version: 1,
        names: ["鶏もも肉", "ご飯"],
        status: {
          dishId,
          status: "estimated",
          ingredientAddition: { name: "ゆで卵", failed: true },
        },
      });
    });
  });

  describe("数字を入れて足したあと、名前を直したとき", () => {
    beforeEach(async () => {
      await pushApplied(enterIngredientWrite(dishId));
      clock.advance(1000);
    });

    describe("推定し直しに失敗したとき", () => {
      beforeEach(async () => {
        mockCreateEstimationProviderError(
          new LlmCallBadRequestError({ errorType: "invalid_request_error" }),
        );
        await pushApplied(updateDishWrite(dishId, { name: "謎の料理" }));
        await runEstimationAlarm(accountId);
      });

      test("足した材料だけの栄養を、食べた分のすべてとして数えないこと", async () => {
        expect({ status: (await readContents()).status, ...(await readCounted()) }).toEqual({
          status: { dishId, status: "failed" },
          recordedIntakes: [],
          feedbackNutritions: [undefined],
        });
      });
    });

    describe("推定し直しで料理が見つからなかったとき", () => {
      beforeEach(async () => {
        mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
        await pushApplied(updateDishWrite(dishId, { name: "謎の料理" }));
        await runEstimationAlarm(accountId);
      });

      test("足した材料だけの栄養を、食べた分のすべてとして数えないこと", async () => {
        expect({ status: (await readContents()).status, ...(await readCounted()) }).toEqual({
          status: { dishId, status: "no_dishes" },
          recordedIntakes: [],
          feedbackNutritions: [undefined],
        });
      });
    });
  });

  describe("名前を直して推定できなくなった、材料の無い料理に足したとき", () => {
    beforeEach(async () => {
      mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
      await pushApplied(updateDishWrite(dishId, { name: "謎の料理" }));
      await runEstimationAlarm(accountId);
      clock.advance(1000);
    });

    describe("足す材料を推定できたとき", () => {
      beforeEach(async () => {
        mockCreateEstimationProviderOk();
        await pushApplied(estimateDishIngredientWrite(dishId));
        await runEstimationAlarm(accountId);
      });

      test("足した材料だけを持つ、推定できたの状態の料理になること", async () => {
        const { names, status } = await readContents();
        expect({ names, status }).toEqual({
          names: ["ゆで卵"],
          status: { dishId, status: "estimated" },
        });
      });
    });

    test("推定できないと、料理なしの状態のまま、推定できなかったことを届けること", async () => {
      await pushApplied(estimateDishIngredientWrite(dishId));
      await runEstimationAlarm(accountId);
      expect((await readContents()).status).toEqual({
        dishId,
        status: "no_dishes",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });
  });

  describe("その日の推定の回数を使い切っているとき", () => {
    let countedOn: string;
    beforeEach(async () => {
      await pushApplied(estimateDishIngredientWrite(dishId, { name: "ゆで卵", amount: "1個" }));
      countedOn = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
      await insertCountedEstimations(accountId, countedOn, 14);
      await runEstimationAlarm(accountId);
    });

    test("足している材料の名前を、翌日に推定の状態に添えて届けること", async () => {
      expect((await readContents()).status).toEqual({
        dishId,
        status: "deferred_to_next_day",
        ingredientAddition: { name: "ゆで卵", failed: false },
      });
    });

    test("次の日に、書いた名前と量のまま推定して足し、予定に名前と量を残さないこと", async () => {
      clock.advance(Date.parse(`${addDays(countedOn, 1)}T00:01:00+09:00`) - Date.now());
      await runEstimationAlarm(accountId);
      expect({
        target: readIdentifyDishesRequests(provider).at(-1)?.target,
        contents: await readContents(),
        schedules: await readAdditionSchedules(),
      }).toEqual({
        target: {
          type: "ingredient",
          ingredient: { dishName: "親子丼", name: "ゆで卵", amount: "1個" },
        },
        contents: {
          version: 2,
          names: ["鶏もも肉", "ご飯", "ゆで卵"],
          status: { dishId, status: "estimated" },
        },
        schedules: [],
      });
    });
  });

  describe("サブスクリプションが切れているとき", () => {
    beforeEach(async () => {
      await placeFreeTrialLastDay(
        accountId,
        addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), -10),
      );
      await pushApplied(estimateDishIngredientWrite(dishId, { name: "ゆで卵", amount: "1個" }));
      await runEstimationAlarm(accountId);
    });

    test("足している材料の名前を、サブスクリプションを待っている状態に添えて届けること", async () => {
      expect((await readContents()).status).toEqual({
        dishId,
        status: "awaiting_subscription",
        ingredientAddition: { name: "ゆで卵", failed: false },
      });
    });

    test("使えるようになると、書いた名前と量のまま推定して足すこと", async () => {
      await markTestUser(accountId);
      clock.advance(1000);
      await pushSyncWrites(sessionToken, { writes: [], isFinalBatch: true });
      await runEstimationAlarm(accountId);
      expect({
        target: readIdentifyDishesRequests(provider).at(-1)?.target,
        contents: await readContents(),
        schedules: await readAdditionSchedules(),
      }).toEqual({
        target: {
          type: "ingredient",
          ingredient: { dishName: "親子丼", name: "ゆで卵", amount: "1個" },
        },
        contents: {
          version: 2,
          names: ["鶏もも肉", "ご飯", "ゆで卵"],
          status: { dishId, status: "estimated" },
        },
        schedules: [],
      });
    });
  });

  describe("受け付けられない書き込みを送ったとき", () => {
    test("名前が空白だけなら、範囲の外として受け付けないこと", async () => {
      expect(await push(estimateDishIngredientWrite(dishId, { name: "　" }))).toMatchObject({
        result: "rejected",
        rejectionReason: "out_of_range",
      });
    });

    test("名前が101文字なら、範囲の外として受け付けないこと", async () => {
      expect(
        await push(estimateDishIngredientWrite(dishId, { name: "あ".repeat(101) })),
      ).toMatchObject({
        result: "rejected",
        rejectionReason: "out_of_range",
      });
    });

    test("量が空白だけなら、範囲の外として受け付けないこと", async () => {
      expect(await push(estimateDishIngredientWrite(dishId, { amount: " " }))).toMatchObject({
        result: "rejected",
        rejectionReason: "out_of_range",
      });
    });

    test("量が51文字なら、範囲の外として受け付けないこと", async () => {
      expect(
        await push(estimateDishIngredientWrite(dishId, { amount: "1".repeat(51) })),
      ).toMatchObject({
        result: "rejected",
        rejectionReason: "out_of_range",
      });
    });

    test("無い料理への書き込みを、記録が無いとして受け付けないこと", async () => {
      expect(await push(estimateDishIngredientWrite(generateRecordId()))).toMatchObject({
        result: "rejected",
        rejectionReason: "record_not_found",
      });
    });
  });

  describe("本番のサーバーで材料を足したとき", () => {
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      await pushApplied(
        estimateDishIngredientWrite(dishId, { name: "ひみつの卵", amount: "ひとつまみ" }),
      );
      clock.advance(5000);
    });

    test("推定ごとの出来事を、きっかけを「材料を足した」で送り、書いた名前と量を送らないこと", async () => {
      await runEstimationAlarm(accountId);
      expect({
        ended: readPostHogCapturedEvents(captureSpy)
          .filter(({ event }) => event === "estimation_ended")
          .map(({ properties }) => ({
            trigger: properties["trigger"],
            finalStatus: properties["final_status"],
            ingredientCount: properties["ingredient_count"],
          })),
        sendsWrittenText: /ひみつ|ひとつまみ/.test(JSON.stringify(captureSpy.mock.calls)),
      }).toEqual({
        ended: [{ trigger: "ingredient_added", finalStatus: "estimated", ingredientCount: 1 }],
        sendsWrittenText: false,
      });
    });

    describe("推定の呼び出し中に料理を消したとき", () => {
      beforeEach(async () => {
        const { promise: replyAfter, resolve: reply } = Promise.withResolvers<void>();
        mockCreateEstimationProviderOk({ replyAfter });
        const alarm = runDurableObjectAlarm(getAccountDurableObject(env, accountId));
        await waitForEstimationAttempts(accountId, 2);
        await pushApplied(deleteDishWrite(dishId));
        reply();
        await alarm;
      });

      test("届いた材料を捨て、「料理が消えた」で送ること", async () => {
        expect({
          ended: readPostHogCapturedEvents(captureSpy)
            .filter(({ event }) => event === "estimation_ended")
            .map(({ properties }) => [properties["trigger"], properties["final_status"]]),
          added: await readRows(accountId, "SELECT * FROM added_ingredients"),
        }).toEqual({ ended: [["ingredient_added", "dish_deleted"]], added: [] });
      });
    });
  });

  describe("数字を入れて材料1つにまとめた料理に、推定で材料を足したとき", () => {
    beforeEach(async () => {
      await pushApplied(
        enterIngredientWrite(dishId, {
          name: "親子丼",
          positionInDish: 0,
          replacedIngredientIds: [chickenId, riceId],
        }),
      );
      await pushApplied(estimateDishIngredientWrite(dishId));
      await runEstimationAlarm(accountId);
    });

    test("まとめた材料を残して足し、名前を直しても推定し直さないこと", async () => {
      clock.advance(1000);
      await pushApplied(updateDishWrite(dishId, { name: "特製親子丼" }));
      const { names, status } = await readContents();
      expect({ names, status: status?.["status"] }).toEqual({
        names: ["親子丼", "ゆで卵"],
        status: "estimated",
      });
    });
  });
});
