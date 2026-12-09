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
  // g は ① が見積もった合計を使う。量と1単位あたりを別々に答えさせると、LLM が重ねて答えて桁が跳ねる（#517）
  edibleGramsPerUnit: ingredient.edibleGrams / ingredient.quantity,
});
