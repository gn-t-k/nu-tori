import { match, P } from "ts-pattern";
import type { NutrientName } from "../../../domain/food-composition/nutrient-name";
import type { Ingredient } from "../ingredient";
import type { NutrientAmount } from "../nutrient-amount";
import { shopPublishedBasisGrams } from "../shop-published-basis-grams";

// kcal も材料の kcal の和で、P・F・C から出し直さない（ADR-0016）
export const computeNutrientTotal = (
  ingredients: readonly Pick<
    Ingredient,
    "quantity" | "edibleGramsPerUnit" | "nutrientSource" | "nutrients"
  >[],
  nutrient: NutrientName,
): NutrientAmount => {
  let sum = 0;
  let hasKnown = false;
  let hasUnknown = false;
  for (const ingredient of ingredients) {
    const value = ingredient.nutrients[nutrient];
    if (value === undefined) {
      hasUnknown = true;
    } else {
      sum += (value * ingredient.quantity * ingredient.edibleGramsPerUnit) / basisGrams(ingredient);
      hasKnown = true;
    }
  }
  if (!hasUnknown) {
    return { type: "exactly", value: sum };
  }
  return hasKnown ? { type: "at_least", value: sum } : { type: "unknown" };
};

const basisGrams = ({ nutrientSource }: Pick<Ingredient, "nutrientSource">): number =>
  match(nutrientSource)
    .with({ type: "nutrition_label" }, ({ labelBasisGrams }) => labelBasisGrams)
    .with({ type: "entered" }, (entered) => entered.basisGrams)
    .with({ type: "shop_published" }, () => shopPublishedBasisGrams)
    .with({ type: P.union("food_composition", "estimated") }, () => 100)
    .exhaustive();
