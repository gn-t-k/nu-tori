import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { findMealsEatenOn } from "../../meal/domain/find-meals-eaten-on";
import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import { listUnrepeatableDishNames } from "../../meal/domain/list-unrepeatable-dish-names";
import type { MealContents } from "../../meal/domain/meal-contents";
import type { MealWrite } from "../../meal/domain/meal-write";
import { readMealsContents } from "../../meal/domain/read-meal-contents";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { MealRepeatAnswer } from "./meal-repeat-answer";

export type MealRepeatWrite = Extract<MealWrite, { type: "create_usual_dish_meal" }>;

export const planMealRepeats = (
  stores: Parameters<typeof readMealsContents>[0],
  sentText: Pick<SentText, "sentAt" | "timeZone">,
  answers: readonly MealRepeatAnswer[],
  corrections: readonly MealCorrection[],
): R.Result<MealRepeatWrite[], UnrepeatableMealError> => {
  const deletedIds = new Set(corrections.flatMap(listDeletedIds));
  const repeats = answers.flatMap(({ eatenAt, dishNames }) => {
    const meal = findRepeatableMeal(stores, sentText, { eatenAt, dishNames }, deletedIds);
    return meal === undefined ? [] : [{ meal, dishNames }];
  });
  const writes = [...Map.groupBy(repeats, ({ meal }) => meal.meal.id).values()].map((ofMeal) =>
    toWrite(
      sentText,
      ofMeal[0]?.meal.dishes.filter(({ dish }) =>
        ofMeal.some(({ dishNames }) => dishNames.includes(dish.name)),
      ) ?? [],
    ),
  );
  return repeats.length === answers.length &&
    writes.every(({ dishes }) => isWithinAcceptedRange("usualDishMealDishCount", dishes.length))
    ? R.succeed(writes)
    : R.fail(new UnrepeatableMealError());
};

export class UnrepeatableMealError extends ErrorFactory({
  name: "UnrepeatableMealError",
  message: "写せる前の食事が見つからない",
}) {}

const listDeletedIds = (correction: MealCorrection): RecordId[] =>
  correction.type === "dish_deletion"
    ? [correction.dishId]
    : correction.type === "ingredient_deletion"
      ? [correction.ingredientId]
      : [];

const findRepeatableMeal = (
  stores: Parameters<typeof readMealsContents>[0],
  { sentAt }: Pick<SentText, "sentAt">,
  { eatenAt, dishNames }: MealRepeatAnswer,
  deletedIds: ReadonlySet<RecordId>,
): MealContents | undefined => {
  const day = eatenAt.slice(0, "YYYY-MM-DD".length);
  const mealIds = findMealsEatenOn(stores.meal, { firstDay: day, lastDay: day })
    .filter((meal) => formatEatenAt(meal) === eatenAt && meal.sentAt.getTime() <= sentAt.getTime())
    .map(({ id }) => id);
  return readMealsContents(stores, mealIds)
    .map((contents) => withoutDeleted(contents, deletedIds))
    .find((contents) => {
      const unrepeatable = listUnrepeatableDishNames(contents);
      return dishNames.every(
        (name) =>
          contents.dishes.some(({ dish }) => dish.name === name) && !unrepeatable.includes(name),
      );
    });
};

const withoutDeleted = (
  contents: MealContents,
  deletedIds: ReadonlySet<RecordId>,
): MealContents => ({
  ...contents,
  dishes: contents.dishes
    .filter(({ dish }) => !deletedIds.has(dish.id))
    .map((dish) => ({
      ...dish,
      ingredients: dish.ingredients.filter(({ id }) => !deletedIds.has(id)),
    })),
});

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
