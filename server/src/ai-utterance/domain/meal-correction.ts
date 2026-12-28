import type { RecordId } from "../../domain/record-id";

export type MealCorrection =
  | ({ type: "dish_quantity"; dishId: RecordId } & Named & QuantityChange)
  | ({ type: "dish_name"; dishId: RecordId; toName: string } & Named)
  | ({ type: "dish_deletion"; dishId: RecordId } & Named)
  | ({ type: "ingredient_quantity"; ingredientId: RecordId } & Named & QuantityChange)
  | ({ type: "ingredient_deletion"; ingredientId: RecordId } & Named);

export const mealCorrectionTypes = [
  "dish_quantity",
  "dish_name",
  "dish_deletion",
  "ingredient_quantity",
  "ingredient_deletion",
] as const satisfies readonly MealCorrection["type"][];

type Named = { name: string };

type QuantityChange = { unit: string; fromQuantity: number; toQuantity: number };
