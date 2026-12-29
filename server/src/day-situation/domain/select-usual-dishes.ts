import type { SituationMeal, UsualDish } from "./day-situation";
import { roundNutrition } from "./sum-meal-nutrition";

export const selectUsualDishes = ({
  mealsToday,
  pastMealsNewestFirst,
  minimumKcal,
  maximumKcal,
}: {
  mealsToday: readonly SituationMeal[];
  pastMealsNewestFirst: readonly SituationMeal[];
  minimumKcal: number;
  maximumKcal: number;
}): UsualDish[] => {
  const namesEatenToday = new Set(
    mealsToday.flatMap(({ dishes }) => dishes?.map(({ name }) => name) ?? []),
  );
  const servings = pastMealsNewestFirst.flatMap((pastMeal) =>
    (pastMeal.dishes ?? []).map((dish) => ({ ...dish, meal: pastMeal })),
  );
  return [...Map.groupBy(servings, ({ name }) => name)]
    .flatMap(([name, dishServings]) => {
      const mealCount = new Set(dishServings.map((serving) => serving.meal)).size;
      const newestNutrition = dishServings.find(
        ({ nutrition }) => nutrition !== undefined,
      )?.nutrition;
      return newestNutrition === undefined ||
        newestNutrition.energyKcal > maximumKcal ||
        newestNutrition.energyKcal < minimumKcal ||
        mealCount < 2 ||
        namesEatenToday.has(name) ||
        !dishServings.some(({ meal: { slot } }) => slot === "昼" || slot === "夜")
        ? []
        : [{ name, nutrition: roundNutrition(newestNutrition), mealCount }];
    })
    .toSorted((a, b) => b.mealCount - a.mealCount)
    .slice(0, maximumUsualDishes)
    .map(({ name, nutrition }) => ({ name, nutrition }));
};

const maximumUsualDishes = 8;
