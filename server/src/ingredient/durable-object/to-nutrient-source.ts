import type { IngredientNutrientSource } from "../domain/ingredient";

export const toNutrientSource = ({
  foodNumber,
  labelBasisGrams,
  enteredBasisGrams,
}: {
  foodNumber: string | null;
  labelBasisGrams: number | null;
  enteredBasisGrams: number | null;
}): IngredientNutrientSource => {
  if (enteredBasisGrams !== null) {
    return { type: "entered", basisGrams: enteredBasisGrams };
  }
  if (labelBasisGrams !== null) {
    return { type: "nutrition_label", labelBasisGrams };
  }
  if (foodNumber !== null) {
    return { type: "food_composition", foodNumber };
  }
  return { type: "estimated" };
};
