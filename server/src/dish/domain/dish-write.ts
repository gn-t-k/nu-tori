import type { RecordId } from "../../domain/record-id";

export type DishWrite = { id: RecordId } & (
  | {
      type: "create_dish";
      dishId: RecordId;
      mealId: RecordId;
      name: string;
      positionInMeal: number;
    }
  | { type: "delete_dish"; dishId: RecordId }
  | {
      type: "update_dish";
      dishId: RecordId;
      name: string;
      quantity: DishQuantityCorrection | undefined;
    }
  | {
      type: "estimate_dish_ingredient";
      dishId: RecordId;
      name: string;
      amount: string | undefined;
    }
);

export type DishQuantityCorrection = {
  value: number;
  proportionedIngredients: readonly { ingredientId: RecordId; quantity: number }[];
};

export const dishWriteTypes: readonly string[] = Object.keys({
  create_dish: true,
  delete_dish: true,
  update_dish: true,
  estimate_dish_ingredient: true,
} satisfies Record<DishWrite["type"], true>);
