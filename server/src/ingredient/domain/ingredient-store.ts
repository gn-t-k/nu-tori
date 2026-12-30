import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type {
  AddedIngredient,
  CopiedIngredient,
  Ingredient,
  NewIngredient,
  PluginIngredient,
} from "./ingredient";

export type IngredientStore = {
  find: (id: RecordId) => Ingredient | undefined;
  findMany: (ids: readonly RecordId[]) => ReadonlyMap<RecordId, Ingredient>;
  findCurrentOfDishes: (
    dishIds: readonly RecordId[],
  ) => ReadonlyMap<RecordId, readonly Ingredient[]>;
  hasDeletion: (id: RecordId) => boolean;
  isReplaced: (id: RecordId) => boolean;
  findIdsOfMeal: (mealId: RecordId) => RecordId[];
  findIdsOfDish: (dishId: RecordId) => RecordId[];
  findCurrentIdsOfDish: (dishId: RecordId) => RecordId[];
  findMealIdsNamed: (words: readonly string[]) => ReadonlySet<RecordId>;
  countCurrentOfDishes: (dishIds: readonly RecordId[]) => ReadonlyMap<RecordId, number>;
  insert: (ingredient: NewIngredient) => void;
  insertCopy: (ingredient: CopiedIngredient) => void;
  insertFromPlugin: (ingredient: PluginIngredient) => void;
  insertAdded: (ingredient: AddedIngredient) => void;
  insertQuantityCorrection: (receiptId: AppliedWriteReceiptId, quantity: number) => void;
  remove: (ids: readonly RecordId[]) => void;
  removeCorrections: (ids: readonly RecordId[]) => void;
  insertDeletions: (ids: readonly RecordId[], receiptId: WriteReceiptId) => void;
};
