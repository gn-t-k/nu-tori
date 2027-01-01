import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { deleteIngredientWrite } from "../../ingredient/http/testing/delete-ingredient-write";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import { updateMealWrite } from "../../meal/http/testing/update-meal-write";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import type { CorrectableMeal } from "../domain/correctable-meal";
import type { MealCorrectionAnswer } from "../domain/meal-correction-answer";
import { mockCreateConversationProviderOk } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";
import { readGenerateReplyContexts } from "./testing/read-generate-reply-contexts";

const sendText = () => ({
  ...createSentTextWrite({ sentText: { body: "実際の量に調整した" } }),
  showsMealCorrections: true,
});

const halvedRice = {
  type: "ingredient",
  dishName: "親子丼",
  name: "ご飯",
  quantity: { value: 100, unit: "g" },
};

describe("使う人がアプリで直した食事を、返事の文脈に入れる", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let meal: Awaited<ReturnType<typeof recordEstimatedMeal>>;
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
  });

  const push = async (...writes: unknown[]) => {
    await pushSyncWrites(sessionToken, { writes });
    clock.advance(60_000);
  };

  const readUserEditedMeals = async (
    writes: readonly unknown[] = [sendText()],
    corrections: (meals: readonly CorrectableMeal[]) => MealCorrectionAnswer[] = () => [],
  ) => {
    const spy = mockCreateConversationProviderOk({
      classification: "conversation",
      reply: ({ structuredValues }) => ({
        body: "確かめました。",
        mealIds: [],
        corrections: corrections(structuredValues.correctableMeals ?? []),
      }),
    });
    await push(...writes);
    await runEstimationAlarm(accountId);
    return readGenerateReplyContexts(spy).at(-1)?.structuredValues.userEditedMeals;
  };

  const halveRice = () => updateIngredientWrite(meal.ingredientId("ご飯"), 100);

  test("直していなければ、空にすること", async () => {
    expect(await readUserEditedMeals()).toEqual([]);
  });

  test("材料の量を2回直したら、最後に直した時刻と、いまの量を入れること", async () => {
    await push(updateIngredientWrite(meal.ingredientId("ご飯"), 160));
    await push(halveRice());

    expect(await readUserEditedMeals()).toEqual([
      expect.objectContaining({
        mealId: meal.mealId,
        day: "today",
        lastEditedAt: expect.stringMatching(/T12:02$/),
        editedItems: [halvedRice],
      }),
    ]);
  });

  test("料理の量を直したら、比例して変わった材料は並べず、料理だけを入れること", async () => {
    await push(
      updateDishWrite(meal.dishId("親子丼"), {
        name: "親子丼",
        quantity: {
          value: 0.5,
          proportionedIngredients: [
            { ingredientId: meal.ingredientId("鶏もも肉"), quantity: 40 },
            { ingredientId: meal.ingredientId("ご飯"), quantity: 100 },
          ],
        },
      }),
    );

    expect((await readUserEditedMeals())?.map(({ editedItems }) => editedItems)).toEqual([
      [{ type: "dish", name: "親子丼", quantity: { value: 0.5, unit: "杯" } }],
    ]);
  });

  test("材料を消したら、その料理を入れること", async () => {
    await push(deleteIngredientWrite(meal.ingredientId("鶏もも肉")));

    expect((await readUserEditedMeals())?.map(({ editedItems }) => editedItems)).toEqual([
      [{ type: "dish", name: "親子丼", quantity: { value: 1, unit: "杯" } }],
    ]);
  });

  test("食べた時刻を直したら、直した項目に時刻を入れること", async () => {
    await push(updateMealWrite(meal.mealId, Date.now() - 30 * 60_000));

    expect((await readUserEditedMeals())?.map(({ editedItems }) => editedItems)).toEqual([
      [{ type: "eaten_at" }],
    ]);
  });

  test("直しと文章が1つの要求で届いても、文章を送った時刻までの直しとして入れること", async () => {
    const edited = await readUserEditedMeals([halveRice(), sendText()]);

    expect(edited?.map(({ editedItems }) => editedItems)).toEqual([[halvedRice]]);
  });

  test("返事が当てた直しは、次の返事で使う人の直しに入れないこと", async () => {
    await readUserEditedMeals([sendText()], (meals) =>
      meals
        .flatMap(({ dishes }) => dishes)
        .filter(({ name }) => name === "親子丼")
        .map(({ name, number }) => ({
          name,
          number,
          change: "multiply",
          numerator: 1,
          denominator: 2,
        })),
    );

    expect(await readUserEditedMeals()).toEqual([]);
  });
});
