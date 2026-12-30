import { computeMealsNutrientTotal } from "./compute-meals-nutrient-total";
import type { MealContents } from "./meal-contents";

export const computeKnownIntake = (meals: readonly MealContents[]) => {
  const energy = computeMealsNutrientTotal(meals, "energy_kcal");
  const protein = computeMealsNutrientTotal(meals, "protein_g");
  const fat = computeMealsNutrientTotal(meals, "fat_g");
  const carbohydrate = computeMealsNutrientTotal(meals, "carbohydrate_g");
  return energy.type === "exactly" &&
    protein.type === "exactly" &&
    fat.type === "exactly" &&
    carbohydrate.type === "exactly"
    ? {
        energyKcal: energy.value,
        proteinG: protein.value,
        fatG: fat.value,
        carbohydrateG: carbohydrate.value,
      }
    : undefined;
};
