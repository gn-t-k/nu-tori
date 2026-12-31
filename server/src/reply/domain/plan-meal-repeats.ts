import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { findMealsEatenOn } from "../../meal/domain/find-meals-eaten-on";
import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import type { MealContents } from "../../meal/domain/meal-contents";
import type { MealWrite } from "../../meal/domain/meal-write";
import { readMealsContents } from "../../meal/domain/read-meal-contents";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { MealRepeatAnswer } from "./meal-repeat-answer";

export type MealRepeatWrite = Extract<MealWrite, { type: "create_usual_dish_meal" }>;

export const planMealRepeats = (
  stores: Pick<
    RecordKindStores,
    "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
  >,
  sentText: Pick<SentText, "sentAt" | "timeZone">,
  answers: readonly MealRepeatAnswer[],
): R.Result<MealRepeatWrite[], UnrepeatableMealError> => {
  const sources = answers.map((answer) => findRepeatableDishes(stores, sentText, answer));
  if (sources.some((dishes) => dishes.length === 0)) {
    return R.fail(new UnrepeatableMealError());
  }
  const distinct = new Map(
    sources.map((dishes) => [dishes.map(({ dish }) => dish.id).join(), dishes]),
  );
  return R.succeed([...distinct.values()].map((dishes) => toWrite(sentText, dishes)));
};

export class UnrepeatableMealError extends ErrorFactory({
  name: "UnrepeatableMealError",
  message: "写せる前の食事が見つからない",
}) {}

const findRepeatableDishes = (
  stores: Parameters<typeof planMealRepeats>[0],
  { sentAt }: Pick<SentText, "sentAt">,
  { eatenAt, dishNames }: MealRepeatAnswer,
): MealContents["dishes"] => {
  const day = eatenAt.slice(0, "YYYY-MM-DD".length);
  const mealIds = findMealsEatenOn(stores.meal, { firstDay: day, lastDay: day })
    .filter((meal) => formatEatenAt(meal) === eatenAt && meal.sentAt.getTime() <= sentAt.getTime())
    .map(({ id }) => id);
  const source = readMealsContents(stores, mealIds).find(({ dishes }) =>
    dishNames.every((name) => dishes.some(({ dish }) => dish.name === name)),
  );
  const dishes = source?.dishes.filter(({ dish }) => dishNames.includes(dish.name)) ?? [];
  return isWithinAcceptedRange("usualDishMealDishCount", dishes.length) ? dishes : [];
};

const toWrite = (
  { sentAt, timeZone }: Pick<SentText, "sentAt" | "timeZone">,
  dishes: MealContents["dishes"],
): MealRepeatWrite => ({
  id: generateRecordId(),
  type: "create_usual_dish_meal",
  meal: {
    id: generateRecordId(),
    eatenAt: sentAt,
    eatenAtUtcOffsetSeconds: computeUtcOffsetSeconds(sentAt, timeZone),
    sentAt,
    sentTimeZone: timeZone,
  },
  dishes: dishes.map(({ dish, ingredients }) => ({
    dishId: generateRecordId(),
    sourceDishId: dish.id,
    ingredients: ingredients.map(({ id }) => ({
      ingredientId: generateRecordId(),
      sourceIngredientId: id,
    })),
  })),
});
