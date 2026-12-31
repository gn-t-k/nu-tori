import type { RecordId } from "../../domain/record-id";
import type { AppliedWriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { AiUtterance } from "./ai-utterance";

export type AiUtteranceStore = {
  find: (id: RecordId) => AiUtterance | undefined;
  findOfSentText: (sentTextId: RecordId) => AiUtterance | undefined;
  findLatestReply: () => { aiUtterance: AiUtterance; repliedAt: Date } | undefined;
  insertMealCorrectionUndo: (receiptId: AppliedWriteReceiptId, aiUtteranceId: RecordId) => void;
};
