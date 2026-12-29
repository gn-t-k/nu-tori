import type { UpcomingAllowance, UsualDish } from "../meal-feedback-request";
import type { MealSlot } from "../../../meal/domain/meal-slot";
import type { FeedbackSituation } from "./feedback-situation";
import { roundNutrition } from "./sum-meal-nutrition";

export const selectUsualDishes = ({
  meal,
  earlierMealsToday,
  pastMealsNewestFirst,
  dayTotal,
  guide,
  upcomingSlots,
  upcomingAllowance,
}: FeedbackSituation & {
  upcomingSlots: readonly MealSlot[] | undefined;
  upcomingAllowance: UpcomingAllowance | undefined;
}): UsualDish[] => {
  if (upcomingSlots === undefined || upcomingSlots.length === 0) {
    return [];
  }
  const kcalForOneMeal =
    dayTotal === undefined || guide === undefined
      ? Number.POSITIVE_INFINITY
      : (guide.energyKcal - dayTotal.energyKcal) / upcomingSlots.length;
  const minimumKcal = upcomingAllowance === "less_than_usual" ? fullMealKcal : 0;
  const namesEatenToday = new Set(
    [...earlierMealsToday, meal].flatMap(({ dishes }) => dishes?.map(({ name }) => name) ?? []),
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
        newestNutrition.energyKcal > kcalForOneMeal ||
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
const fullMealKcal = 300;
