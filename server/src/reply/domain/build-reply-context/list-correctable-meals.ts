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
    .filter(({ contents }) => contents.estimation === "settled" && contents.dishes.length > 0)
    .map(({ day, contents: { meal, dishes } }) => ({
      mealId: meal.id,
      day,
      eatenAt: formatEatenAt(meal),
      dishes: dishes.map(({ dish, ingredients }) => ({
        number: nextNumber(),
        dishId: dish.id,
        version: dish.version,
        name: dish.name,
        quantity: dish.quantity && { value: dish.quantity.value, unit: dish.quantity.unit },
        ingredients: ingredients.map(({ id, name, quantity, unit }) => ({
          number: nextNumber(),
          ingredientId: id,
          name,
          quantity: { value: quantity, unit },
        })),
      })),
    }));
};
