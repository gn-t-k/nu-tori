import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { MealContents } from "./meal-contents";
import { readMealContents } from "./read-meal-contents";

export const readMealsSentBy = (
  stores: Parameters<typeof readMealContents>[0],
  sentAt: Date,
  sourceDays: number,
): MealContents[] =>
  stores.meal
    .findIdsSentOrEatenSince(new Date(sentAt.getTime() - sourceDays * millisecondsPerDay))
    .flatMap((mealId) => readMealContents(stores, mealId) ?? [])
    .filter(({ meal }) => meal.sentAt.getTime() <= sentAt.getTime());
