import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { SentText } from "./sent-text";
import type { SentTextClassification } from "./sent-text-classification";

export type SentTextStore = {
  find: (id: RecordId) => SentText | undefined;
  insert: (sentText: SentText) => void;
  insertMealCorrectionRequest: (sentTextId: RecordId) => void;
  hasMealCorrectionRequest: (sentTextId: RecordId) => boolean;
  findSentSince: (from: Date) => SentText[];
  findReceivedAt: (id: RecordId) => Date | undefined;
  findUnclassified: () => { sentText: SentText; receivedAt: Date }[];
  insertClassification: (classification: {
    sentTextId: RecordId;
    classifiedAt: Date;
    result: SentTextClassification;
  }) => void;
  insertClassificationCall: (call: { id: RecordId; sentTextId: RecordId; calledAt: Date }) => void;
  countClassificationCallsAfter: (after: Date) => number;
  findMealIdsInSentEatenOrder: (sentTextId: RecordId) => RecordId[];
  insertConversationResend: (receiptId: WriteReceiptId) => void;
  insertConversationResendMealDeletion: (receiptId: WriteReceiptId, mealId: RecordId) => void;
  insertResend: (receiptId: WriteReceiptId) => void;
};
