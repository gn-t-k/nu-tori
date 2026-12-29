import { computeMedian } from "../../../domain/compute-median";
import type { MainNutrition } from "../main-nutrition";
import type { MealSlot } from "../../../meal/domain/meal-slot";
import type { FeedbackMeal } from "./feedback-situation";
import { sumByDay } from "./sum-meal-nutrition";

export const computeUsualKcal = ({
  slot,
  pastMealsNewestFirst,
  guide,
}: {
  slot: MealSlot;
  pastMealsNewestFirst: readonly FeedbackMeal[];
  guide: MainNutrition;
}): number => {
  const days = sumByDay(pastMealsNewestFirst.filter((meal) => meal.slot === slot));
  return Math.round(
    days.length < 2
      ? guide.energyKcal * guideShares[slot]
      : computeMedian(days.map(({ energyKcal }) => energyKcal)),
  );
};

const guideShares: Record<MealSlot, number> = { 朝: 0.25, 昼: 0.35, 間食: 0.05, 夜: 0.35 };
