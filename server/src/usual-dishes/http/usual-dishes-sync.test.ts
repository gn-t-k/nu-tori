import { generateRecordId } from "../../domain/record-id";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import {
  mockCreateEstimationProviderError,
  mockCreateEstimationProviderOk,
} from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { recordPhotographedMeal } from "../../estimation/http/testing/record-photographed-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { createUsualDishMealWrite } from "../../meal/http/testing/create-usual-dish-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { markTestUser } from "../../subscription-status/http/testing/mark-test-user";
import { usualDishesRecordId } from "../domain/usual-dishes-record-id";
import { beforeEach, describe, expect, test } from "vitest";

const dishIdsIgnoringOrder = (
  record: Record<string, unknown> | undefined,
): string[] | undefined => {
  const dishIds = record?.["dishIds"];
  return Array.isArray(dishIds) ? dishIds.map(String).toSorted() : undefined;
};

const hourMs = 60 * 60 * 1000;

describe("いつもの料理の同期", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let pullUsualDishes: (afterSequence?: number) => Promise<PullResult["changes"]>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
    mockCreateEstimationProviderOk();
    pullUsualDishes = async (afterSequence = 0) =>
      (
        await (await pullSyncChanges(sessionToken, { afterSequence })).json<PullResult>()
      ).changes.filter(({ kind }) => ["usual_dishes", "usual_dishes_absence"].includes(kind));
  });

  describe("食事を1つも記録していないとき", () => {
    test("変更が届かないこと", async () => {
      expect(await pullUsualDishes()).toEqual([]);
    });
  });

  describe("食事と読み分けた文章を送り、推定の結果を当てたとき", () => {
    let dishIds: string[];
    beforeEach(async () => {
      mockCreateConversationProviderOk({ classification: "meal" });
      await pushSyncWrites(sessionToken, { writes: [createSentTextWrite()] });
      await runEstimationAlarm(accountId);
      dishIds = (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
        .filter(({ kind }) => kind === "dish")
        .map(({ recordId }) => recordId);
    });

    test("推定でできた料理の ID が届くこと", async () => {
      expect(dishIdsIgnoringOrder((await pullUsualDishes())[0]?.record)).toEqual(
        dishIds.toSorted(),
      );
    });
  });

  describe("推定できた食事が1つあるとき", () => {
    let mealId: string;
    let oyakodonId: string;
    let greenTeaId: string;
    let estimated: Awaited<ReturnType<typeof recordEstimatedMeal>>;
    beforeEach(async () => {
      estimated = await recordEstimatedMeal(accountId, sessionToken);
      mealId = estimated.mealId;
      oyakodonId = estimated.dishId("親子丼");
      greenTeaId = estimated.dishId("緑茶");
    });

    const recordMealEatenAfter = async (milliseconds: number) => {
      const meal = (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes.find(
        ({ kind, recordId }) => kind === "meal" && recordId === mealId,
      );
      const eatenAt = meal?.record["eatenAt"];
      if (typeof eatenAt !== "number") {
        throw new Error("推定できた食事の時刻が届いていない");
      }
      clock.advance(milliseconds + hourMs);
      await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({
            meal: { eatenAt: eatenAt + milliseconds },
          }),
        ],
      });
    };

    test("取りに行くと、その食事の料理の ID が1つの記録で届くこと", async () => {
      const [change, ...rest] = await pullUsualDishes();
      expect({
        rest,
        kind: change?.kind,
        recordId: change?.recordId,
        dishIds: dishIdsIgnoringOrder(change?.record),
      }).toEqual({
        rest: [],
        kind: "usual_dishes",
        recordId: usualDishesRecordId,
        dishIds: [oyakodonId, greenTeaId].toSorted(),
      });
    });

    describe("ちょうど 28 × 24 時間あとに食べた食事を記録したとき", () => {
      beforeEach(async () => {
        await recordMealEatenAfter(28 * 24 * hourMs);
      });

      test("前の食事の料理が入ること", async () => {
        expect(dishIdsIgnoringOrder((await pullUsualDishes())[0]?.record)).toEqual(
          [oyakodonId, greenTeaId].toSorted(),
        );
      });
    });

    describe("28 × 24 時間と 1 ミリ秒あとに食べた食事を記録したとき", () => {
      beforeEach(async () => {
        await recordMealEatenAfter(28 * 24 * hourMs + 1);
      });

      test("前の食事の料理が入らず、無くなったことが届くこと", async () => {
        expect((await pullUsualDishes()).map(({ kind }) => kind)).toEqual(["usual_dishes_absence"]);
      });
    });

    describe("29 × 24 時間あとに送った文章を食事と読み分け、推定できなかったとき", () => {
      let sequenceBeforeClassification: number;
      beforeEach(async () => {
        await markTestUser(accountId);
        clock.advance(29 * 24 * hourMs);
        mockCreateConversationProviderOk({ classification: "meal" });
        mockCreateEstimationProviderError(
          new LlmCallBadRequestError({ errorType: "invalid_request_error" }),
        );
        await pushSyncWrites(sessionToken, { writes: [createSentTextWrite()] });
        sequenceBeforeClassification = (
          await (await pullSyncChanges(sessionToken)).json<PullResult>()
        ).nextAfterSequence;
        clock.advance(1000);
        await runEstimationAlarm(accountId);
      });

      test("前の食事の料理が入らず、無くなったことが届くこと", async () => {
        expect(
          (await pullUsualDishes(sequenceBeforeClassification)).map(({ kind }) => kind),
        ).toEqual(["usual_dishes_absence"]);
      });
    });

    describe("その食事を消したとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(mealId)] });
      });

      test("取りに行くと、無くなったことが届くこと", async () => {
        expect(await pullUsualDishes()).toEqual([
          {
            sequence: expect.any(Number),
            kind: "usual_dishes_absence",
            recordId: usualDishesRecordId,
            record: {},
          },
        ]);
      });
    });

    describe("料理を1つ消したとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, { writes: [deleteDishWrite(greenTeaId)] });
      });

      test("消した料理が入らないこと", async () => {
        expect((await pullUsualDishes())[0]?.record).toEqual({ dishIds: [oyakodonId] });
      });
    });

    describe("材料の量を直したとき", () => {
      let sequenceBeforeCorrection: number;
      beforeEach(async () => {
        const { changes, nextAfterSequence } = await (
          await pullSyncChanges(sessionToken)
        ).json<PullResult>();
        const ingredient = changes.find(({ kind }) => kind === "ingredient");
        if (ingredient === undefined) {
          throw new Error("推定で材料ができていない");
        }
        sequenceBeforeCorrection = nextAfterSequence;
        await pushSyncWrites(sessionToken, {
          writes: [updateIngredientWrite(ingredient.recordId, 123)],
        });
      });

      test("取りに行くと、いつもの料理の変更が届くこと", async () => {
        const changes = await pullUsualDishes(sequenceBeforeCorrection);
        expect(
          changes.map(({ kind, record }) => ({ kind, dishIds: dishIdsIgnoringOrder(record) })),
        ).toEqual([{ kind: "usual_dishes", dishIds: [oyakodonId, greenTeaId].toSorted() }]);
      });
    });

    describe("料理の名前を直し、推定し直しを待っているとき", () => {
      beforeEach(async () => {
        clock.advance(1000);
        await pushSyncWrites(sessionToken, {
          writes: [updateDishWrite(oyakodonId, { name: "カツ丼" })],
        });
      });

      test("推定し直しを待っている料理が入らないこと", async () => {
        expect((await pullUsualDishes())[0]?.record).toEqual({ dishIds: [greenTeaId] });
      });

      describe("推定し直しができなかったとき", () => {
        beforeEach(async () => {
          mockCreateEstimationProviderError(
            new LlmCallBadRequestError({ errorType: "invalid_request_error" }),
          );
          clock.advance(1000);
          await runEstimationAlarm(accountId);
        });

        test("推定できなかった料理が入らないこと", async () => {
          expect((await pullUsualDishes())[0]?.record).toEqual({ dishIds: [greenTeaId] });
        });
      });
    });

    describe("あとで、いつもの料理から親子丼を選んで記録したとき", () => {
      let copiedOyakodonId: string;
      beforeEach(async () => {
        clock.advance(60 * 60 * 1000);
        const write = createUsualDishMealWrite([
          {
            dishId: oyakodonId,
            ingredientIds: [estimated.ingredientId("鶏もも肉"), estimated.ingredientId("ご飯")],
          },
        ]);
        const [copiedOyakodon] = write.dishes;
        if (copiedOyakodon === undefined) {
          throw new Error("親子丼の写しが無い");
        }
        copiedOyakodonId = copiedOyakodon.dishId;
        await pushSyncWrites(sessionToken, { writes: [write] });
      });

      test("親子丼を2回記録したとして先に並べ、写しの料理の ID に替わること", async () => {
        expect((await pullUsualDishes())[0]?.record).toEqual({
          dishIds: [copiedOyakodonId, greenTeaId],
        });
      });
    });

    describe("あとで、同じ名前の料理を持つ食事を写真で送ったとき", () => {
      let sequenceBeforeEstimation: number;
      let newerOyakodonId: string;
      let newerGreenTeaId: string;
      beforeEach(async () => {
        clock.advance(60 * 60 * 1000);
        await recordPhotographedMeal(sessionToken);
        sequenceBeforeEstimation = (await (await pullSyncChanges(sessionToken)).json<PullResult>())
          .nextAfterSequence;
        await runEstimationAlarm(accountId);
        const changes = (
          await (
            await pullSyncChanges(sessionToken, { afterSequence: sequenceBeforeEstimation })
          ).json<PullResult>()
        ).changes;
        const newDishId = (name: string) => {
          const found = changes.find(
            ({ kind, record }) => kind === "dish" && record["name"] === name,
          );
          if (found === undefined) {
            throw new Error(`推定で ${name} ができていない`);
          }
          return found.recordId;
        };
        newerOyakodonId = newDishId("親子丼");
        newerGreenTeaId = newDishId("緑茶");
      });

      test("推定の結果を当てたあとに、新しい料理の ID に替わった記録が届くこと", async () => {
        expect(
          (await pullUsualDishes(sequenceBeforeEstimation)).map(({ record }) =>
            dishIdsIgnoringOrder(record),
          ),
        ).toEqual([[newerOyakodonId, newerGreenTeaId].toSorted()]);
      });

      describe("新しい食事の料理を1つ消したとき", () => {
        beforeEach(async () => {
          await pushSyncWrites(sessionToken, { writes: [deleteDishWrite(newerGreenTeaId)] });
        });

        test("前の食事の同じ名前の料理を写す元にすること", async () => {
          expect(dishIdsIgnoringOrder((await pullUsualDishes())[0]?.record)).toEqual(
            [newerOyakodonId, greenTeaId].toSorted(),
          );
        });
      });
    });
  });
});
