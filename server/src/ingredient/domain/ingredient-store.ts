import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { AddedIngredient, CopiedIngredient, Ingredient, NewIngredient } from "./ingredient";

export type IngredientStore = {
  find: (id: RecordId) => Ingredient | undefined;
  hasDeletion: (id: RecordId) => boolean;
  isReplaced: (id: RecordId) => boolean;
  findIdsOfMeal: (mealId: RecordId) => RecordId[];
  findIdsOfDish: (dishId: RecordId) => RecordId[];
  findCurrentIdsOfDish: (dishId: RecordId) => RecordId[];
  insert: (ingredient: NewIngredient) => void;
  insertCopy: (ingredient: CopiedIngredient) => void;
  insertAdded: (ingredient: AddedIngredient) => void;
  insertQuantityCorrection: (receiptId: AppliedWriteReceiptId, quantity: number) => void;
  remove: (ids: readonly RecordId[]) => void;
  removeCorrections: (ids: readonly RecordId[]) => void;
  insertDeletions: (ids: readonly RecordId[], receiptId: WriteReceiptId) => void;
};
