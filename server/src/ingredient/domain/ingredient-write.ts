import type { RecordId } from "../../domain/record-id";

export type IngredientWrite = { id: RecordId } & (
  | { type: "update_ingredient"; ingredientId: RecordId; quantity: number }
  | { type: "delete_ingredient"; ingredientId: RecordId }
  | {
      type: "enter_ingredient";
      ingredientId: RecordId;
      dishId: RecordId;
      name: string;
      quantity: number;
      unit: string;
      nutrients: Readonly<Record<string, number>>;
      positionInDish: number;
      replacedIngredientIds: readonly RecordId[];
    }
);

export const ingredientWriteTypes: readonly string[] = Object.keys({
  update_ingredient: true,
  delete_ingredient: true,
  enter_ingredient: true,
} satisfies Record<IngredientWrite["type"], true>);
