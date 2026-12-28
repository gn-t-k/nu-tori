import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { mockCreateConversationProviderOk } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";
import type { CorrectableMeal } from "../domain/correctable-meal";
import type { MealCorrectionAnswer } from "../domain/meal-correction-answer";
import { readGenerateReplyContexts } from "./testing/read-generate-reply-contexts";

describe("書いて伝えた食事の直しに、直し方を付けて返事をする", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let meal: Awaited<ReturnType<typeof recordEstimatedMeal>>;
  let pullRecordsOf: (kind: string) => Promise<Record<string, unknown>[]>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const tomorrow = new Date(Date.now() + 86_400_000);
    clock = useFakeClock(
      Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate() + 1, 3),
    );
    meal = await recordEstimatedMeal(accountId, sessionToken);
    clock.advance(60_000);
    pullRecordsOf = async (kind) =>
      (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
        .filter((change) => change.kind === kind)
        .map(({ record }) => record);
  });

  const send = async (flags: { showsMealCorrections?: boolean }) => {
    await pushSyncWrites(sessionToken, {
      writes: [{ ...createSentTextWrite({ sentText: { body: "半分残した" } }), ...flags }],
    });
    await runEstimationAlarm(accountId);
  };

  test("直し方を見せるアプリの文章なら、直し方が返事に付いて届き、記録は変わらないこと", async () => {
    const dishId = meal.dishId("親子丼");
    reply((meals) => [
      { ...targetNamed(meals, "親子丼"), change: "multiply", numerator: 1, denominator: 2 },
    ]);
    await send({ showsMealCorrections: true });
    const [dish] = await pullRecordsOf("dish");

    expect(await pullRecordsOf("ai_utterance")).toEqual([
      expect.objectContaining({
        mealCorrections: [
          {
            type: "dish_quantity",
            dishId,
            name: "親子丼",
            unit: "杯",
            fromQuantity: 1,
            toQuantity: 0.5,
          },
        ],
      }),
    ]);
    expect(dish).toMatchObject({ quantity: 1 });
  });

  test("材料の量・材料の削除・料理の名前・料理の削除の直し方が、一覧の順に届くこと", async () => {
    reply((meals) => [
      { ...targetNamed(meals, "緑茶"), change: "rename", toName: "麦茶" },
      { ...targetNamed(meals, "ご飯"), change: "set", quantity: 100 },
      { ...targetNamed(meals, "鶏もも肉"), change: "remove" },
    ]);
    await send({ showsMealCorrections: true });
    clock.advance(60_000);
    reply((meals) => [{ ...targetNamed(meals, "緑茶"), change: "remove" }]);
    await send({ showsMealCorrections: true });

    expect(
      (await pullRecordsOf("ai_utterance")).map(({ mealCorrections }) => mealCorrections),
    ).toEqual([
      [
        {
          type: "ingredient_deletion",
          ingredientId: meal.ingredientId("鶏もも肉"),
          name: "鶏もも肉",
        },
        {
          type: "ingredient_quantity",
          ingredientId: meal.ingredientId("ご飯"),
          name: "ご飯",
          unit: "g",
          fromQuantity: 200,
          toQuantity: 100,
        },
        { type: "dish_name", dishId: meal.dishId("緑茶"), name: "緑茶", toName: "麦茶" },
      ],
      [{ type: "dish_deletion", dishId: meal.dishId("緑茶"), name: "緑茶" }],
    ]);
  });

  test("旗の無い書き込みも受け付け、直せる料理を文脈に入れず、直し方の無い返事が届くこと", async () => {
    const spy = reply(() => []);
    await send({});

    expect(
      readGenerateReplyContexts(spy).map(
        ({ structuredValues }) => structuredValues.correctableMeals,
      ),
    ).toEqual([undefined]);
    expect(await pullRecordsOf("ai_utterance")).toEqual([
      expect.objectContaining({ mealCorrections: [] }),
    ]);
  });

  test("一覧に無い番号を答えたら、返事にせず、読めない応答として記録すること", async () => {
    reply(() => [{ number: 99, name: "親子丼", change: "remove" }]);
    await send({ showsMealCorrections: true });

    expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    expect(
      await readRows(accountId, "SELECT result FROM reply_generation_attempt_results"),
    ).toEqual([{ result: "invalid_response" }]);
  });

  test("読み分けに、この文章より前に送った昨日と今日の食事を渡すこと", async () => {
    const spy = reply(() => []);
    await send({});
    const provider = spy.mock.results[0]?.value;

    expect(provider && vi.mocked(provider.classifySentText).mock.calls).toEqual([
      [
        {
          body: "半分残した",
          recentMeals: [
            expect.objectContaining({
              day: "today",
              estimation: "settled",
              dishes: expect.arrayContaining([expect.objectContaining({ name: "親子丼" })]),
            }),
          ],
        },
      ],
    ]);
  });
});

const reply = (corrections: (meals: readonly CorrectableMeal[]) => MealCorrectionAnswer[]) =>
  mockCreateConversationProviderOk({
    classification: "conversation",
    reply: ({ structuredValues }) => ({
      body: "半分にしますね。",
      mealIds: [],
      corrections: corrections(structuredValues.correctableMeals ?? []),
    }),
  });

const targetNamed = (meals: readonly CorrectableMeal[], name: string) => {
  const found = meals
    .flatMap(({ dishes }) => dishes.flatMap((dish) => [dish, ...dish.ingredients]))
    .find((item) => item.name === name);
  if (found === undefined) {
    throw new Error(`直せる料理と材料に ${name} が無い`);
  }
  return { number: found.number, name };
};
