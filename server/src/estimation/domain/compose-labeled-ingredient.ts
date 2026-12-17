import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import { composeIngredientAmount } from "./compose-ingredient-amount";
import type { EstimatedDish } from "./estimated-dish";
import type { IdentifiedIngredient } from "./estimation-provider";

export const composeLabeledIngredient = (
  ingredient: Omit<IdentifiedIngredient, "nutritionLabel">,
  nutritionLabel: NonNullable<IdentifiedIngredient["nutritionLabel"]>,
): EstimatedDish["ingredients"][number] => ({
  ...composeIngredientAmount(ingredient),
  nutrientSource: { type: "nutrition_label", labelBasisGrams: nutritionLabel.basisGrams },
  nutrients: Object.fromEntries(
    Object.entries(nutritionLabel.nutrients).filter(([nutrient]) => isNutrientName(nutrient)),
  ),
});
