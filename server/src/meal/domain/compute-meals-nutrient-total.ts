import type { NutrientName } from "../../domain/food-composition/nutrient-name";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import { markIncomplete } from "../../ingredient/domain/mark-incomplete";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";
import type { MealContents } from "./meal-contents";

export const computeMealsNutrientTotal = (
  meals: readonly MealContents[],
  nutrient: NutrientName,
): NutrientAmount => {
  const total = computeNutrientTotal(
    meals.flatMap(({ dishes }) => dishes.flatMap(({ ingredients }) => ingredients)),
    nutrient,
  );
  return meals.every(isFullyKnown) ? total : markIncomplete(total);
};

const isFullyKnown = ({ estimation, dishes }: MealContents): boolean =>
  estimation === "settled" &&
  dishes.every(
    ({ ingredients, keepsOnlyAddedIngredients }) =>
      ingredients.length > 0 && !keepsOnlyAddedIngredients,
  );
