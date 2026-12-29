import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { MealStore } from "../../meal/domain/meal-store";
import { learnUsualMealTimes } from "./learn-usual-meal-times";
import type { UsualMealTimes } from "./usual-meal-times";

export const readUsualMealTimes = (
  store: Pick<MealStore, "findLatestEatenAt" | "findEatenBetween">,
): UsualMealTimes | undefined => {
  const latestEatenAt = store.findLatestEatenAt();
  if (latestEatenAt === undefined) {
    return undefined;
  }
  const rangeDays = 14;
  return learnUsualMealTimes(
    store.findEatenBetween(
      new Date(latestEatenAt.getTime() - rangeDays * millisecondsPerDay),
      latestEatenAt,
    ),
  );
};
