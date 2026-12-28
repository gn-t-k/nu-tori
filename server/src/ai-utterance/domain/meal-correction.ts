import type { RecordId } from "../../domain/record-id";

export type MealCorrection =
  | ({ type: "dish_quantity" } & DishTarget & QuantityChange)
  | ({ type: "dish_name"; toName: string } & DishTarget)
  | ({ type: "dish_deletion" } & DishTarget)
  | ({ type: "ingredient_quantity" } & IngredientTarget & QuantityChange)
  | ({ type: "ingredient_deletion" } & IngredientTarget);

export const mealCorrectionTypes = [
  "dish_quantity",
  "dish_name",
  "dish_deletion",
  "ingredient_quantity",
  "ingredient_deletion",
] as const satisfies readonly MealCorrection["type"][];

type DishTarget = { mealId: RecordId; dishId: RecordId; name: string };

type IngredientTarget = DishTarget & { ingredientId: RecordId; dishName: string };

type QuantityChange = { unit: string; fromQuantity: number; toQuantity: number };
