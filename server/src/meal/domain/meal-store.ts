import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { Meal } from "./meal";

export type MealStore = {
  find: (id: RecordId) => Meal | undefined;
  hasDeletion: (id: RecordId) => boolean;
  findUsedPhotoIds: (photoIds: readonly RecordId[]) => RecordId[];
  findEatenTimesBetween: (
    from: Date,
    to: Date,
  ) => Pick<Meal, "eatenAt" | "eatenAtUtcOffsetSeconds">[];
  findIdsSentOrEatenSince: (from: Date) => RecordId[];
  insert: (meal: Meal) => void;
  insertEatenAtCorrection: (receiptId: AppliedWriteReceiptId, eatenAt: Date) => void;
  removeCorrections: (id: RecordId) => void;
  remove: (id: RecordId) => void;
  insertDeletion: (receiptId: WriteReceiptId) => void;
  insertPhotoDeletions: (photoIds: readonly RecordId[], receiptId: WriteReceiptId) => void;
};
