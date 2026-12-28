import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import type { Ingredient } from "../domain/ingredient";

export const toNutrients = (
  rows: readonly { nutrient: string; amount: number }[],
): Ingredient["nutrients"] =>
  Object.fromEntries(
    rows.flatMap(({ nutrient, amount }) => (isNutrientName(nutrient) ? [[nutrient, amount]] : [])),
  );
