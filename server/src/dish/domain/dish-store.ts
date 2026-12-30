import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { Dish, DishCopy, DishEstimationApplication, NewDish, DishWithQuantity } from "./dish";
import type { DishQuantityCorrection } from "./dish-write";

export type DishStore = {
  find: (id: RecordId) => Dish | undefined;
  findMany: (ids: readonly RecordId[]) => ReadonlyMap<RecordId, Dish>;
  findName: (id: RecordId) => string | undefined;
  findNames: (ids: readonly RecordId[]) => ReadonlyMap<RecordId, string>;
  exists: (id: RecordId) => boolean;
  hasDeletion: (id: RecordId) => boolean;
  wasAddedByUser: (id: RecordId) => boolean;
  findNewestReestimationEndedAt: (id: RecordId) => Date | undefined;
  findIdsOfMeal: (mealId: RecordId) => RecordId[];
  findMealIdsNamed: (words: readonly string[]) => ReadonlySet<RecordId>;
  insert: (dish: NewDish) => void;
  insertCopy: (receiptId: AppliedWriteReceiptId, copy: DishCopy) => void;
  insertWithQuantity: (dish: DishWithQuantity) => void;
  insertEstimationApplication: (application: DishEstimationApplication) => void;
  insertNameCorrection: (receiptId: AppliedWriteReceiptId, name: string) => void;
  insertQuantityCorrection: (
    receiptId: AppliedWriteReceiptId,
    correction: DishQuantityCorrection,
  ) => void;
  insertIngredientEdit: (
    receiptId: AppliedWriteReceiptId,
    edit: { dishId: RecordId; versionIncrement: number },
  ) => void;
  remove: (ids: readonly RecordId[]) => void;
  removeCorrections: (ids: readonly RecordId[]) => void;
  insertDeletions: (ids: readonly RecordId[], receiptId: WriteReceiptId) => void;
};
