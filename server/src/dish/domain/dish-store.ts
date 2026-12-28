import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { Dish, DishCopy, DishEstimationApplication, NewDish } from "./dish";
import type { DishQuantityCorrection } from "./dish-write";

export type DishStore = {
  find: (id: RecordId) => Dish | undefined;
  findName: (id: RecordId) => string | undefined;
  exists: (id: RecordId) => boolean;
  hasDeletion: (id: RecordId) => boolean;
  wasAddedByUser: (id: RecordId) => boolean;
  findNewestReestimationEndedAt: (id: RecordId) => Date | undefined;
  countEdits: (id: RecordId) => number;
  findIdsOfMeal: (mealId: RecordId) => RecordId[];
  insert: (dish: NewDish) => void;
  insertCopy: (receiptId: AppliedWriteReceiptId, copy: DishCopy) => void;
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
