import type { EstimatedDish } from "./estimated-dish";
import type { IdentifiedIngredient } from "./estimation-provider";

export const composeIngredientAmount = (
  ingredient: Pick<IdentifiedIngredient, "name" | "quantity" | "unit" | "edibleGrams">,
): Pick<
  EstimatedDish["ingredients"][number],
  "name" | "quantity" | "unit" | "edibleGramsPerUnit"
> => ({
  name: ingredient.name,
  quantity: ingredient.quantity,
  unit: ingredient.unit,
  edibleGramsPerUnit: ingredient.edibleGrams / ingredient.quantity,
});
