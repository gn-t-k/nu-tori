import { generateRecordId } from "../../../domain/record-id";

export const deleteIngredientWrite = (
  ingredientId: string,
): { id: string; type: "delete_ingredient"; ingredientId: string } => ({
  id: generateRecordId(),
  type: "delete_ingredient",
  ingredientId,
});
