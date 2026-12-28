import type { Dish } from "../../dish/domain/dish";
import type { Ingredient } from "../../ingredient/domain/ingredient";

export type CorrectedDishSnapshot = {
  dish: Pick<Dish, "id" | "mealId" | "name" | "quantity" | "positionInMeal">;
  ingredients: readonly Omit<Ingredient, "dishId">[];
  afterCorrection: { state: "deleted" } | { state: "remaining"; editCount: number };
};
