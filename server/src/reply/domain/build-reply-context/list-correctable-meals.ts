import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
import type { Ingredient } from "../../../ingredient/domain/ingredient";
import type { RecentMeal } from "../../../meal/domain/select-recent-meals";
import type { CorrectableMeal } from "../correctable-meal";

export const listCorrectableMeals = (recentMeals: readonly RecentMeal[]): CorrectableMeal[] => {
  let lastNumber = 0;
  const nextNumber = (): number => {
    lastNumber += 1;
    return lastNumber;
  };
  return recentMeals
    .filter(({ contents }) => contents.estimation === "settled")
    .map(({ day, contents: { meal, dishes } }) => ({
      mealId: meal.id,
      day,
      eatenAt: formatEatenAt(meal),
      // 元に戻した料理は推定の状態を持たない。端末は、量の無い料理を推定の前と読む
      dishes: dishes.flatMap(({ dish: { id: dishId, name, quantity }, ...contents }) =>
        contents.hasFailedEstimation || quantity === undefined
          ? []
          : [
              {
                number: nextNumber(),
                dishId,
                name,
                quantity: {
                  value: quantity.value,
                  unit: quantity.unit,
                  gramsPerUnit: sumRecordedGrams(contents.ingredients) / quantity.value,
                },
                isShopPublished: contents.ingredients.some(isShopPublished),
                ingredients: contents.ingredients.map((ingredient) => ({
                  number: nextNumber(),
                  ingredientId: ingredient.id,
                  name: ingredient.name,
                  quantity: {
                    value: ingredient.quantity,
                    unit: ingredient.unit,
                    gramsPerUnit: isShopPublished(ingredient) ? 0 : ingredient.edibleGramsPerUnit,
                  },
                })),
              },
            ],
      ),
      dishVersions: dishes.map(({ dish }) => ({ dishId: dish.id, version: dish.version })),
    }))
    .filter(({ dishes }) => dishes.length > 0);
};

const isShopPublished = ({ nutrientSource }: Pick<Ingredient, "nutrientSource">): boolean =>
  nutrientSource.type === "shop_published";

const sumRecordedGrams = (
  ingredients: readonly Pick<Ingredient, "quantity" | "edibleGramsPerUnit" | "nutrientSource">[],
): number =>
  ingredients.some(isShopPublished)
    ? 0
    : ingredients.reduce(
        (sum, { quantity, edibleGramsPerUnit }) => sum + quantity * edibleGramsPerUnit,
        0,
      );
