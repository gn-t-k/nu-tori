import type { Dish } from "../../dish/domain/dish";
import type { NewIngredient } from "../../ingredient/domain/ingredient";

export type EstimatedDish = Pick<Dish, "name"> & {
  quantity: number;
  unit: string;
  ingredients: readonly Omit<NewIngredient, "id" | "dishId" | "estimationId" | "positionInDish">[];
};
