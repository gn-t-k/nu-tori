import type { RecordId } from "../../domain/record-id";

export type IngredientWrite = { id: RecordId } & {
  type: "update_ingredient";
  ingredientId: RecordId;
  quantity: number;
};

export const ingredientWriteTypes: readonly string[] = Object.keys({
  update_ingredient: true,
} satisfies Record<IngredientWrite["type"], true>);
