import type { NutrientAmount } from "./nutrient-amount";

export type MainNutrients = {
  energyKcal: NutrientAmount;
  proteinG: NutrientAmount;
  fatG: NutrientAmount;
  carbohydrateG: NutrientAmount;
};
