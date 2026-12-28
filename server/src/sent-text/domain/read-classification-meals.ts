import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import { readMealsSentBy } from "../../meal/domain/read-meals-sent-by";
import { selectRecentMeals } from "../../meal/domain/select-recent-meals";
import type { ClassificationMeal } from "../../reply/domain/conversation-provider";
import type { SentText } from "./sent-text";

// 時差の大きい地域で食べた昨日の食事も入る日数
const sourceDays = 3;

export const readClassificationMeals = (
  stores: Parameters<typeof readMealsSentBy>[0],
  sentText: SentText,
): ClassificationMeal[] =>
  selectRecentMeals(readMealsSentBy(stores, sentText.sentAt, sourceDays), sentText).map(
    ({ day, contents: { meal, estimation, dishes } }) => ({
      day,
      eatenAt: formatEatenAt(meal),
      estimation,
      dishes: dishes.map(({ dish, ingredients }) => ({
        name: dish.name,
        ingredientNames: ingredients.map(({ name }) => name),
      })),
    }),
  );
