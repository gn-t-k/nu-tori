import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import type {
  IdentificationTarget,
  IdentifiedDishes,
  IdentifiedIngredient,
} from "./estimation-provider";
import { isNonNegative } from "./is-non-negative";
import { isPossibleInFood } from "./is-possible-in-food";

// Claude の構造化出力は数値の範囲を使えないので、量が 0 より大きいことなどをここで確かめる。
export const isValidIdentifiedDishes = (
  { dishes }: IdentifiedDishes,
  target: Pick<IdentificationTarget, "type">,
): boolean =>
  (target.type === "meal" || dishes.length <= 1) &&
  (target.type !== "ingredient" || dishes.every(({ ingredients }) => ingredients.length === 1)) &&
  dishes.every(
    (dish) =>
      isPresentText(dish.name) &&
      isPositive(dish.quantity) &&
      isPresentText(dish.unit) &&
      dish.ingredients.length > 0 &&
      dish.ingredients.every(
        (ingredient) =>
          isPresentText(ingredient.name) &&
          isPositive(ingredient.quantity) &&
          isPresentText(ingredient.unit) &&
          isPositive(ingredient.edibleGrams) &&
          (ingredient.nutritionLabel === undefined ||
            isValidNutritionLabel(ingredient.nutritionLabel)),
      ),
  );

const isValidNutritionLabel = ({
  basisGrams,
  basisGramsEstimated,
  nutrients,
}: NonNullable<IdentifiedIngredient["nutritionLabel"]>): boolean =>
  isPositive(basisGrams) &&
  Object.entries(nutrients).every(
    ([nutrient, amount]) =>
      isNutrientName(nutrient) &&
      isNonNegative(amount) &&
      (basisGramsEstimated || isPossibleInFood(nutrient, amount, basisGrams)),
  );

const isPresentText = (text: string): boolean => text.trim().length > 0;

const isPositive = (value: number): boolean => Number.isFinite(value) && value > 0;
