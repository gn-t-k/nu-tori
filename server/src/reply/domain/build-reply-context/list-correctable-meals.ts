import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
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
      // 元に戻した料理は推定の状態を持たない。失敗の印は消え、量が無ければ端末が推定の前と読むので、どちらも入れない
      dishes: dishes.flatMap(({ dish: { id: dishId, name, quantity }, ...contents }) =>
        contents.hasFailedEstimation || quantity === undefined
          ? []
          : [
              {
                number: nextNumber(),
                dishId,
                name,
                quantity: { value: quantity.value, unit: quantity.unit },
                ingredients: contents.ingredients.map((ingredient) => ({
                  number: nextNumber(),
                  ingredientId: ingredient.id,
                  name: ingredient.name,
                  quantity: { value: ingredient.quantity, unit: ingredient.unit },
                })),
              },
            ],
      ),
      dishVersions: dishes.map(({ dish }) => ({ dishId: dish.id, version: dish.version })),
    }))
    .filter(({ dishes }) => dishes.length > 0);
};
