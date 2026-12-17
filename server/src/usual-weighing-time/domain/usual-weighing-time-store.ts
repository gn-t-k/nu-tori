import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { UsualWeighingTime } from "./usual-weighing-time";

export type UsualWeighingTimeStore = {
  find: () => UsualWeighingTime | undefined;
  insert: (id: RecordId) => void;
  insertChange: (receiptId: WriteReceiptId, minuteOfDay: number) => void;
};
