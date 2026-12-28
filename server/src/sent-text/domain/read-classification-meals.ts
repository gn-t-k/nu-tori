import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import { readMealsSentBy } from "../../meal/domain/read-meals-sent-by";
import { selectRecentMeals } from "../../meal/domain/select-recent-meals";
import type { ClassificationMeal } from "../../reply/domain/conversation-provider";
import type { SentText } from "./sent-text";

const daysCoveringYesterdayInAnyTimeZone = 3;

export const readClassificationMeals = (
  stores: Parameters<typeof readMealsSentBy>[0],
  sentText: SentText,
): ClassificationMeal[] =>
  selectRecentMeals(
    readMealsSentBy(stores, sentText.sentAt, daysCoveringYesterdayInAnyTimeZone),
    sentText,
  ).map(({ day, contents: { meal, estimation, dishes } }) => ({
    day,
    eatenAt: formatEatenAt(meal),
    estimation,
    dishes: dishes.map(({ dish, ingredients }) => ({
      name: dish.name,
      ingredientNames: ingredients.map(({ name }) => name),
    })),
  }));
