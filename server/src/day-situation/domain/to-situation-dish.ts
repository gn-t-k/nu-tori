import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { MealContents } from "../../meal/domain/meal-contents";
import type { SituationDish } from "./day-situation";
import type { MainNutrition } from "./main-nutrition";

export const toSituationDish = ({
  dish,
  ingredients,
  keepsOnlyAddedIngredients,
}: MealContents["dishes"][number]): SituationDish => ({
  name: dish.name,
  nutrition:
    ingredients.length === 0 || keepsOnlyAddedIngredients
      ? undefined
      : computeKnownNutrition(ingredients),
  ingredientNames: ingredients.map(({ name }) => name),
});

const computeKnownNutrition = (ingredients: readonly Ingredient[]): MainNutrition | undefined => {
  const energyKcal = computeKnownTotal(ingredients, "energy_kcal");
  const protein = computeKnownTotal(ingredients, "protein_g");
  const fat = computeKnownTotal(ingredients, "fat_g");
  const carbohydrate = computeKnownTotal(ingredients, "carbohydrate_g");
  return energyKcal === undefined ||
    protein === undefined ||
    fat === undefined ||
    carbohydrate === undefined
    ? undefined
    : { energyKcal, protein, fat, carbohydrate };
};

const computeKnownTotal = (
  ingredients: readonly Ingredient[],
  nutrient: Parameters<typeof computeNutrientTotal>[1],
): number | undefined => {
  const total = computeNutrientTotal(ingredients, nutrient);
  return total.type === "exactly" ? total.value : undefined;
};
