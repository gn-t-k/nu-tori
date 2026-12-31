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

export type MealRepeatQuery = { eatenAt: string; dishNames: readonly string[] };

export type MealRepeatWrite = Extract<MealWrite, { type: "create_usual_dish_meal" }>;

type RefusedMealRepeat = { result: "not_found" } | { result: "not_repeatable" };

export type MealRepeatAnswer =
  | { result: "planned"; dishNames: readonly string[] }
  | RefusedMealRepeat;

type MealRepeatPlan =
  | { result: "planned"; dishNames: readonly string[]; write: MealRepeatWrite }
  | RefusedMealRepeat;

export const planMealRepeat = (
  stores: Pick<
    RecordKindStores,
    "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
  >,
  { sentAt, timeZone }: Pick<SentText, "sentAt" | "timeZone">,
  { eatenAt, dishNames }: MealRepeatQuery,
): MealRepeatPlan => {
  const day = eatenAt.slice(0, "YYYY-MM-DD".length);
  const mealIds = findMealsEatenOn(stores.meal, { firstDay: day, lastDay: day })
    .filter((meal) => formatEatenAt(meal) === eatenAt && meal.sentAt.getTime() <= sentAt.getTime())
    .map(({ id }) => id);
  const source = readMealsContents(stores, mealIds).find(({ dishes }) =>
    dishNames.every((name) => dishes.some(({ dish }) => dish.name === name)),
  );
  if (source === undefined) {
    return { result: "not_found" };
  }
  const dishes = source.dishes.filter(({ dish }) => dishNames.includes(dish.name));
  if (
    source.estimation !== "settled" ||
    !dishes.every(isEstimated) ||
    !isWithinAcceptedRange("usualDishMealDishCount", dishes.length)
  ) {
    return { result: "not_repeatable" };
  }
  return {
    result: "planned",
    dishNames: dishes.map(({ dish }) => dish.name),
    write: {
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
    },
  };
};

const isEstimated = ({
  ingredients,
  hasFailedEstimation,
}: MealContents["dishes"][number]): boolean => ingredients.length > 0 && !hasFailedEstimation;
