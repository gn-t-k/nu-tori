import type { MainNutrition } from "./main-nutrition";
import type { SituationMeal } from "./day-situation";

export const sumMealNutrition = (
  meals: readonly Pick<SituationMeal, "dishes">[],
): MainNutrition | undefined => {
  const nutritions = meals.flatMap(
    ({ dishes }) => dishes?.map(({ nutrition }) => nutrition) ?? [undefined],
  );
  const known = nutritions.filter((nutrition) => nutrition !== undefined);
  const totalOf = (key: keyof MainNutrition) =>
    known.reduce((sum, nutrition) => sum + nutrition[key], 0);
  return known.length < nutritions.length
    ? undefined
    : roundNutrition({
        energyKcal: totalOf("energyKcal"),
        protein: totalOf("protein"),
        fat: totalOf("fat"),
        carbohydrate: totalOf("carbohydrate"),
      });
};

export const sumByDay = (meals: readonly SituationMeal[]): MainNutrition[] =>
  [...Map.groupBy(meals, ({ daysAgo }) => daysAgo).values()].flatMap(
    (dayMeals) => sumMealNutrition(dayMeals) ?? [],
  );

export const roundMealNutrition = <TMeal extends Pick<SituationMeal, "dishes">>(meal: TMeal) => ({
  ...meal,
  dishes: meal.dishes?.map(({ nutrition, ...dish }) => ({
    ...dish,
    nutrition: nutrition === undefined ? undefined : roundNutrition(nutrition),
  })),
});

export const roundNutrition = (nutrition: MainNutrition): MainNutrition => ({
  energyKcal: Math.round(nutrition.energyKcal),
  protein: Math.round(nutrition.protein),
  fat: Math.round(nutrition.fat),
  carbohydrate: Math.round(nutrition.carbohydrate),
});
