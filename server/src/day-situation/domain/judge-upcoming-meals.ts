import type { MealSlot } from "../../meal/domain/meal-slot";
import { computeUsualKcal } from "./compute-usual-kcal";
import type { SituationMeal, UpcomingAllowance, UpcomingMeals } from "./day-situation";
import type { MainNutrition } from "./main-nutrition";
import { selectUsualDishes } from "./select-usual-dishes";

export const judgeUpcomingMeals = ({
  slots,
  hasUnrecordedSlots,
  mealsToday,
  pastMealsNewestFirst,
  dayTotal,
  guide,
}: {
  slots: readonly MealSlot[];
  hasUnrecordedSlots: boolean;
  mealsToday: readonly SituationMeal[];
  pastMealsNewestFirst: readonly SituationMeal[];
  dayTotal: MainNutrition | undefined;
  guide: MainNutrition | undefined;
}): UpcomingMeals => {
  if (slots.length === 0) {
    return { slots, energy: undefined, usualDishes: [] };
  }
  if (dayTotal === undefined || guide === undefined) {
    return {
      slots,
      energy: undefined,
      usualDishes: selectUsualDishes({
        mealsToday,
        pastMealsNewestFirst,
        minimumKcal: 0,
        maximumKcal: Number.POSITIVE_INFINITY,
      }),
    };
  }
  const remainingKcal = guide.energyKcal - dayTotal.energyKcal;
  const usualKcal = slots.reduce(
    (sum, slot) => sum + computeUsualKcal({ slot, pastMealsNewestFirst, guide }),
    0,
  );
  const allowance = judgeAllowance(remainingKcal / usualKcal, hasUnrecordedSlots);
  return {
    slots,
    energy: { usualKcal, allowance },
    usualDishes: selectUsualDishes({
      mealsToday,
      pastMealsNewestFirst,
      minimumKcal: allowance === "less_than_usual" ? fullMealKcal : 0,
      maximumKcal: remainingKcal / slots.length,
    }),
  };
};

const fullMealKcal = 300;

const judgeAllowance = (ratio: number, hasUnrecordedSlots: boolean): UpcomingAllowance => {
  if (ratio < lessThanUsualBelow) {
    return "less_than_usual";
  }
  if (hasUnrecordedSlots) {
    return "unknown";
  }
  return ratio < amplyEnoughFrom ? "as_usual" : "amply_enough";
};

const lessThanUsualBelow = 0.8;
const amplyEnoughFrom = 1.5;
