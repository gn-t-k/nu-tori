import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";

export type ReplyRequest = {
  id: RecordId;
  sentTextId: RecordId;
  countedOn: string;
  trigger:
    | { type: "classification" }
    | { type: "conversation_resend"; receiptId: WriteReceiptId }
    | { type: "resend"; receiptId: WriteReceiptId };
};
