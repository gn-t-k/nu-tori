import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { Meal } from "./meal";
import type { MealUserEdit } from "./meal-user-edit";

export type MealStore = {
  find: (id: RecordId) => Meal | undefined;
  hasDeletion: (id: RecordId) => boolean;
  findUsedPhotoIds: (photoIds: readonly RecordId[]) => RecordId[];
  findEatenBetween: (
    from: Date,
    to: Date,
  ) => Pick<Meal, "id" | "eatenAt" | "eatenAtUtcOffsetSeconds" | "sentAt">[];
  findLatestEatenAt: () => Date | undefined;
  findIdsSentOrEatenSince: (from: Date) => RecordId[];
  findUserEdits: (mealIds: readonly RecordId[]) => MealUserEdit[];
  insert: (meal: Meal) => void;
  insertEatenAtCorrection: (receiptId: AppliedWriteReceiptId, eatenAt: Date) => void;
  removeCorrections: (id: RecordId) => void;
  remove: (id: RecordId) => void;
  insertDeletion: (receiptId: WriteReceiptId) => void;
  insertPhotoDeletions: (photoIds: readonly RecordId[], receiptId: WriteReceiptId) => void;
};
