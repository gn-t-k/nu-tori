import type { MealSummary } from "./meal-summary";

export const halveMeal = <Meal extends MealSummary>(meal: Meal): Meal => ({
  ...meal,
  totals: {
    energyKcal: meal.totals.energyKcal / 2,
    proteinG: meal.totals.proteinG / 2,
    fatG: meal.totals.fatG / 2,
    carbohydrateG: meal.totals.carbohydrateG / 2,
  },
});
