import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { DishStore } from "./dish-store";

// #332 の「消す順」で消す: 親から書き、子から消す
export const deleteDishes = (
  stores: { dish: DishStore; ingredient: IngredientStore },
  { dishIds, ingredientIds }: { dishIds: readonly RecordId[]; ingredientIds: readonly RecordId[] },
  receiptId: WriteReceiptId,
): void => {
  stores.dish.insertDeletions(dishIds, receiptId);
  stores.ingredient.insertDeletions(ingredientIds, receiptId);
  stores.ingredient.removeCorrections(ingredientIds);
  stores.dish.removeCorrections(dishIds);
  stores.ingredient.remove(ingredientIds);
  stores.dish.remove(dishIds);
};
