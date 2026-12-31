import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import { generateRecordId, type RecordId } from "../../domain/record-id";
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
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import type { MealCorrectionAnswer } from "../domain/meal-correction-answer";
import type { MealRepeatAnswer } from "../domain/meal-repeat-answer";
import type { ReplyContext } from "../domain/reply-context";
import { mockCreateConversationProviderOk } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";

describe("前と同じ食事の記録を頼まれて、返事と一緒に記録する", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let source: { mealId: string; eatenAt: string };
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const tomorrow = new Date(Date.now() + 86_400_000);
    clock = useFakeClock(
      Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate() + 1, 3),
    );
    const { mealId } = await recordEstimatedMeal(accountId, sessionToken);
    source = { mealId, eatenAt: await readEatenAt(mealId) };
    clock.advance(60 * 60_000);
  });

  const pullRecordsOf = async (kind: string) =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
      .filter((change) => change.kind === kind)
      .map(({ record }) => record);

  const readEatenAt = async (mealId: string) => {
    const meal = (await pullRecordsOf("meal")).find(({ id }) => id === mealId);
    const localTime = Number(meal?.["eatenAt"]) + Number(meal?.["eatenAtUtcOffsetSeconds"]) * 1000;
    return new Date(localTime).toISOString().slice(0, "YYYY-MM-DDTHH:mm".length);
  };

  const ask = async (
    repeatedMeals: readonly MealRepeatAnswer[],
    {
      mealIdsOfAttempts = [],
      corrections = () => [],
      sentAt = Date.now(),
    }: {
      mealIdsOfAttempts?: readonly (readonly RecordId[])[];
      corrections?: (context: ReplyContext) => readonly MealCorrectionAnswer[];
      sentAt?: number;
    } = {},
  ) => {
    let attempt = 0;
    mockCreateConversationProviderOk({
      classification: "conversation",
      reply: (context) => {
        const mealIds = mealIdsOfAttempts[attempt] ?? [];
        attempt += 1;
        return {
          body: "記録しました。",
          mealIds,
          repeatedMeals,
          corrections: corrections(context),
        };
      },
    });
    await pushSyncWrites(sessionToken, {
      writes: [
        {
          ...createSentTextWrite({ sentText: { body: "じゃあ記録しといて", sentAt } }),
          showsMealCorrections: true,
        },
      ],
    });
    await runEstimationAlarm(accountId);
    return { sentAt };
  };

  const readDishesOf = async (mealId: unknown) => {
    const ingredients = await pullRecordsOf("ingredient");
    return (await pullRecordsOf("dish"))
      .filter((dish) => dish["mealId"] === mealId)
      .toSorted((a, b) => Number(a["positionInMeal"]) - Number(b["positionInMeal"]))
      .map((dish) => ({
        name: dish["name"],
        quantity: dish["quantity"],
        ingredients: ingredients
          .filter(({ dishId }) => dishId === dish["id"])
          .map(({ name, quantity, unit, nutrients }) => ({ name, quantity, unit, nutrients })),
      }));
  };

  const readRepeatedMeals = async () =>
    (await pullRecordsOf("meal")).filter(({ id }) => id !== source.mealId);

  test("送った時刻の食事として、元と同じ料理・量・材料で記録すること", async () => {
    const { sentAt } = await ask([{ eatenAt: source.eatenAt, dishNames: ["親子丼", "緑茶"] }]);
    const [repeated, ...others] = await readRepeatedMeals();
    expect(others).toEqual([]);
    expect(repeated?.["eatenAt"]).toBe(sentAt);
    const sourceDishes = await readDishesOf(source.mealId);
    expect(sourceDishes.map(({ name }) => name)).toEqual(["親子丼", "緑茶"]);
    expect(await readDishesOf(repeated?.["id"])).toEqual(sourceDishes);
  });

  test("名指しされた料理だけを記録すること", async () => {
    await ask([{ eatenAt: source.eatenAt, dishNames: ["緑茶"] }]);
    const [repeated] = await readRepeatedMeals();
    expect((await readDishesOf(repeated?.["id"])).map(({ name }) => name)).toEqual(["緑茶"]);
  });

  test("同じ食事の料理を分けて答えても、1つの食事にまとめて、料理を1回ずつ記録すること", async () => {
    await ask([
      { eatenAt: source.eatenAt, dishNames: ["親子丼", "緑茶"] },
      { eatenAt: source.eatenAt, dishNames: ["緑茶"] },
    ]);
    const [repeated, ...others] = await readRepeatedMeals();
    expect(others).toEqual([]);
    expect((await readDishesOf(repeated?.["id"])).map(({ name }) => name)).toEqual([
      "親子丼",
      "緑茶",
    ]);
  });

  test("同じ返事で材料を消した料理は、消したあとの材料で記録すること", async () => {
    await ask([{ eatenAt: source.eatenAt, dishNames: ["親子丼"] }], {
      corrections: ({ structuredValues: { correctableMeals = [] } }) =>
        correctableMeals
          .flatMap(({ dishes }) => dishes.flatMap(({ ingredients }) => ingredients))
          .filter(({ name }) => name === "鶏もも肉")
          .map(({ number, name }) => ({ number, name, change: "remove" })),
    });
    const [repeated] = await readRepeatedMeals();
    const [oyakodon] = await readDishesOf(source.mealId);
    expect(oyakodon?.ingredients.map(({ name }) => name)).toEqual(["ご飯"]);
    expect(await readDishesOf(repeated?.["id"])).toEqual([oyakodon]);
  });

  describe("返事が確かめに通らず、作り直したとき", () => {
    beforeEach(async () => {
      await ask([{ eatenAt: source.eatenAt, dishNames: ["親子丼"] }], {
        mealIdsOfAttempts: [[generateRecordId()]],
      });
    });

    test("通らなかった返事では記録せず、作り直した返事で1回だけ記録すること", async () => {
      expect(await readRepeatedMeals()).toEqual([]);
      clock.advance(10 * 60_000);
      await runEstimationAlarm(accountId);
      expect(await pullRecordsOf("ai_utterance")).toHaveLength(1);
      expect(await readRepeatedMeals()).toHaveLength(1);
    });
  });

  const readSaved = async () => ({
    replies: await pullRecordsOf("ai_utterance"),
    repeatedMeals: await readRepeatedMeals(),
  });

  test("元の食事に無い料理が混ざるなら、返事も食事も残さないこと", async () => {
    await ask([{ eatenAt: source.eatenAt, dishNames: ["親子丼", "ゆで卵"] }]);
    expect(await readSaved()).toEqual({ replies: [], repeatedMeals: [] });
  });

  test("同じ返事で消した料理を頼まれたら、返事も食事も残さないこと", async () => {
    await ask([{ eatenAt: source.eatenAt, dishNames: ["緑茶"] }], {
      corrections: ({ structuredValues: { correctableMeals = [] } }) =>
        correctableMeals
          .flatMap(({ dishes }) => dishes)
          .filter(({ name }) => name === "緑茶")
          .map(({ number, name }) => ({ number, name, change: "remove" })),
    });
    expect(await readSaved()).toEqual({ replies: [], repeatedMeals: [] });
  });

  test("その日時に食事が無いなら、返事も食事も残さないこと", async () => {
    await ask([{ eatenAt: "2026-01-01T07:00", dishNames: ["親子丼"] }]);
    expect(await readSaved()).toEqual({ replies: [], repeatedMeals: [] });
  });

  describe("元の食事の料理を推定し直しているところのとき", () => {
    beforeEach(async () => {
      mockCreateEstimationProviderError(new LlmCallTimedOutError());
      const dish = (await pullRecordsOf("dish")).find(({ name }) => name === "親子丼");
      await pushSyncWrites(sessionToken, {
        writes: [updateDishWrite(String(dish?.["id"]), { name: "カツ丼" })],
      });
    });

    test("返事も食事も残さないこと", async () => {
      await ask([{ eatenAt: source.eatenAt, dishNames: ["緑茶"] }]);
      expect(await readSaved()).toEqual({ replies: [], repeatedMeals: [] });
    });
  });

  describe("文章を送ったあとに、別の食事を記録したとき", () => {
    let sentAt: number;
    let eatenAt: string;
    beforeEach(async () => {
      sentAt = Date.now();
      clock.advance(60_000);
      const laterMealId = await recordPhotographedMeal(sessionToken);
      await runEstimationAlarm(accountId);
      eatenAt = await readEatenAt(laterMealId);
    });

    test("あとから記録した食事は写さないこと", async () => {
      await ask([{ eatenAt, dishNames: ["緑茶"] }], { sentAt });
      expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    });
  });
});
