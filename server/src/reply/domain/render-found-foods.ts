import nutrientUnits from "../../../../shared/nutrients.json";
import type { FoundFoods } from "../../domain/food-composition/find-foods";
import type { SummarizedNutrientName } from "../../meal/domain/summarize-nutrients";
import { formatAmount, formatNumber } from "./format-nutrients";
import { supplementaryNutrientFormats } from "./supplementary-nutrient-formats";

export const renderFoundFoods = (
  found: readonly FoundFoods[],
  nutrientNames: readonly SummarizedNutrientName[],
): string => {
  const supplementaryNutrientNames = [...new Set(nutrientNames)];
  return found
    .flatMap(({ words, edibleGrams, foods }) =>
      foods.length === 0
        ? [`「${words}」は成分表に無い`]
        : [
            `「${words}」の可食部 ${formatNumber(edibleGrams, 1)} g あたり`,
            ...foods.map((food) => renderFood(food, supplementaryNutrientNames)),
          ],
    )
    .join("\n");
};

const renderFood = (
  { name, nutrients }: FoundFoods["foods"][number],
  supplementaryNutrientNames: readonly SummarizedNutrientName[],
): string =>
  `- ${name}: ${[
    renderAmount(nutrients.energy_kcal, "", " kcal", 0),
    renderAmount(nutrients.protein_g, "たんぱく質 ", " g", 1),
    renderAmount(nutrients.fat_g, "脂質 ", " g", 1),
    renderAmount(nutrients.carbohydrate_g, "炭水化物 ", " g", 1),
    ...supplementaryNutrientNames.map((nutrientName) => {
      const { label, fractionDigits } = supplementaryNutrientFormats[nutrientName];
      const { unit } = nutrientUnits[nutrientName];
      return renderAmount(nutrients[nutrientName], `${label} `, ` ${unit}`, fractionDigits);
    }),
  ].join("、")}`;

const renderAmount = (
  value: number | undefined,
  label: string,
  unit: string,
  fractionDigits: number,
): string =>
  formatAmount(
    value === undefined ? { type: "unknown" } : { type: "exactly", value },
    label,
    unit,
    fractionDigits,
  );
