import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import { isNonNegative } from "./is-non-negative";
import { isPossibleInFood } from "./is-possible-in-food";

export const findImpossibleNutrients = (
  nutrients: Readonly<Record<string, number>>,
  knownBasisGrams: number | undefined,
): string[] =>
  Object.entries(nutrients)
    .filter(
      ([nutrient, amount]) =>
        !isNutrientName(nutrient) ||
        !isNonNegative(amount) ||
        (knownBasisGrams !== undefined && !isPossibleInFood(nutrient, amount, knownBasisGrams)),
    )
    .map(([nutrient]) => nutrient);
