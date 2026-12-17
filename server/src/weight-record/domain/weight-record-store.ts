import type { RecordId } from "../../domain/record-id";
import type {
  AppliedWriteReceiptId,
  WriteReceiptId,
} from "../../domain/sync-ledger/create-sync-ledger";
import type { WeightRecord } from "./weight-record";

export type WeightRecordStore = {
  find: (id: RecordId) => WeightRecord | undefined;
  findAllInMeasuredOrder: () => Pick<WeightRecord, "id" | "weightKg" | "measuredAt" | "timeZone">[];
  findMeasuredBetween: (
    from: Date,
    to: Date,
  ) => Pick<WeightRecord, "id" | "measuredAt" | "timeZone">[];
  existsImportedSample: (healthkitSampleUuid: string) => boolean;
  hasDeletion: (recordId: RecordId) => boolean;
  hasCorrection: (id: RecordId) => boolean;
  insert: (record: Omit<WeightRecord, "version">) => void;
  insertWeightCorrection: (receiptId: AppliedWriteReceiptId, weightKg: number) => void;
  insertMeasuredAtCorrection: (
    receiptId: AppliedWriteReceiptId,
    measuredAt: Pick<WeightRecord, "measuredAt" | "timeZone">,
  ) => void;
  remove: (id: RecordId) => void;
  insertDeletion: (receiptId: WriteReceiptId) => void;
};
