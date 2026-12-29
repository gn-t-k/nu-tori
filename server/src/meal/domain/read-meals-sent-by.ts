import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { MealContents } from "./meal-contents";
import { readMealsContents } from "./read-meal-contents";

export const readMealsSentBy = (
  stores: Parameters<typeof readMealsContents>[0],
  sentAt: Date,
  sourceDays: number,
): MealContents[] =>
  readMealsContents(
    stores,
    stores.meal.findIdsSentOrEatenSince(
      new Date(sentAt.getTime() - sourceDays * millisecondsPerDay),
    ),
  ).filter(({ meal }) => meal.sentAt.getTime() <= sentAt.getTime());
