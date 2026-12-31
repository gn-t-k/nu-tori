import { exampleLabelMeal } from "./example-label-meal";
import { examplePhotoMeals } from "./example-photo-meals";
import { exampleTextMeals } from "./example-text-meals";
import type { MealSummary } from "./meal-summary";

const withoutPhoto = ({ dish, totals }: MealSummary): MealSummary => ({ dish, totals });

export const exampleDay = (() => {
  const curry = examplePhotoMeals.find(({ key }) => key === "curry");
  const onigiri = examplePhotoMeals.find(({ key }) => key === "onigiri");
  const oyakodon = examplePhotoMeals.find(({ key }) => key === "oyakodon");
  const ochazuke = exampleTextMeals.find(({ key }) => key === "ochazuke");
  if (
    curry === undefined ||
    onigiri === undefined ||
    oyakodon === undefined ||
    ochazuke === undefined
  ) {
    throw new Error("LP の見本の1日に使う食事が、見本の食事に無い");
  }
  return {
    guide: { energyKcal: 2000, proteinG: 120, fatG: 55, carbohydrateG: 255 },
    curry,
    ochazuke,
    onigiri: withoutPhoto(onigiri),
    oyakodon: withoutPhoto(oyakodon),
    granolaBar: exampleLabelMeal,
  };
})();

export const sumTotals = (meals: readonly MealSummary[]): MealSummary["totals"] =>
  meals.reduce(
    (sum, { totals }) => ({
      energyKcal: sum.energyKcal + totals.energyKcal,
      proteinG: sum.proteinG + totals.proteinG,
      fatG: sum.fatG + totals.fatG,
      carbohydrateG: sum.carbohydrateG + totals.carbohydrateG,
    }),
    { energyKcal: 0, proteinG: 0, fatG: 0, carbohydrateG: 0 },
  );
