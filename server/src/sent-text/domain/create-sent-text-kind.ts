import { match } from "ts-pattern";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { CurrentRecord } from "../../domain/sync-ledger/current-record";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import {
  type MealDeletionChangeType,
  type MealDeletionStores,
  planMealDeletion,
} from "../../meal/domain/plan-meal-deletion";
import { createReplyRequest } from "../../reply/domain/create-reply-request";
import type { ReplyRequest } from "../../reply/domain/reply-request";
import { computeSentTextReplyStatus } from "../../sent-text-status/domain/compute-sent-text-reply-status";
import type { SentText } from "./sent-text";
import { type SentTextWrite, sentTextWriteTypes } from "./sent-text-write";

export const createSentTextKind = (
  stores: SentTextKindStores,
  receivedAt: Date,
): RecordKind<"sent_text", SentTextWrite, SentText, AddedRecordType> => ({
  name: "sent_text",
  writes: {
    isWrite: (write): write is SentTextWrite => sentTextWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "create_sent_text" }, ({ sentText }) => decideCreate(stores, sentText))
        .with({ type: "resend_sent_text_as_conversation" }, ({ sentTextId }) =>
          decideResendAsConversation(stores, sentTextId, receivedAt),
        )
        .with({ type: "resend_sent_text" }, ({ sentTextId }) =>
          decideResend(stores, sentTextId, receivedAt),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: (recordId): CurrentRecord<SentText> => {
    const sentText = stores.sentText.find(recordId);
    return sentText === undefined ? { status: "absent" } : { status: "value", value: sentText };
  },
});

type AddedRecordType = "sent_text_status" | "meal" | MealDeletionChangeType;

type SentTextKindStores = MealDeletionStores &
  Pick<RecordKindStores, "sentText" | "sentTextStatus" | "writeReplyEvents" | "latestTimeZone">;

const decideCreate = (
  stores: SentTextKindStores,
  sentText: SentText,
): WriteDecision<AddedRecordType> => {
  // 端末と同じ数になるよう、UTF-16 の単位でなくコードポイントで数える（docs/agents/shared-rules.md）
  if (
    !isWithinAcceptedRange("sentTextBodyTrimmedLength", Array.from(sentText.body.trim()).length)
  ) {
    return rejectWrite("create", sentText.id, "out_of_range");
  }
  if (!isTimeZoneName(sentText.timeZone)) {
    return rejectWrite("create", sentText.id, "out_of_range");
  }
  if (stores.sentText.find(sentText.id) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: sentText.id };
  }
  return {
    result: "applied",
    writeKind: "create",
    recordId: sentText.id,
    addedChanges: [{ recordType: "sent_text_status", recordId: sentText.id }],
    usageEvents: [],
    commit: () => {
      stores.sentText.insert(sentText);
    },
  };
};

const decideResendAsConversation = (
  stores: SentTextKindStores,
  sentTextId: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const sentText = stores.sentText.find(sentTextId);
  if (sentText === undefined) {
    return rejectWrite("resend_as_conversation", sentTextId, "record_not_found");
  }
  const classification = stores.sentTextStatus.findClassification(sentTextId);
  if (classification === undefined) {
    return rejectWrite("resend_as_conversation", sentTextId, "not_classified_as_meal");
  }
  if (classification === "conversation") {
    return { result: "unchanged", writeKind: "resend_as_conversation", recordId: sentTextId };
  }
  const deletions = stores.sentText
    .findMealIds(sentTextId)
    .map((mealId) => ({ mealId, plan: planMealDeletion(stores, mealId, receivedAt) }));
  return {
    result: "applied",
    writeKind: "resend_as_conversation",
    recordId: sentTextId,
    addedChanges: [
      { recordType: "sent_text_status", recordId: sentTextId },
      ...deletions.flatMap(({ mealId, plan }) => [
        { recordType: "meal" as const, recordId: mealId },
        ...plan.addedChanges,
      ]),
    ],
    usageEvents: deletions.flatMap(({ plan }) => plan.usageEvents),
    commit: (receiptId, addChange) => {
      stores.sentText.insertConversationResend(receiptId);
      for (const { mealId, plan } of deletions) {
        plan.commit(receiptId, () => {
          stores.sentText.insertConversationResendMealDeletion(receiptId, mealId);
        });
      }
      writeReplyRequest(stores, addChange, {
        sentText,
        receivedAt,
        trigger: { type: "conversation_resend", receiptId },
      });
    },
  };
};

const decideResend = (
  stores: SentTextKindStores,
  sentTextId: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const sentText = stores.sentText.find(sentTextId);
  if (sentText === undefined) {
    return rejectWrite("resend", sentTextId, "record_not_found");
  }
  const replyStatus = computeSentTextReplyStatus(
    stores.sentTextStatus.findReplyRequestProgresses(sentTextId),
  );
  return match(replyStatus)
    .returnType<WriteDecision<AddedRecordType>>()
    .with({ type: "none" }, () => rejectWrite("resend", sentTextId, "reply_not_failed"))
    .with({ type: "awaiting" }, { type: "replied" }, () => ({
      result: "unchanged",
      writeKind: "resend",
      recordId: sentTextId,
    }))
    .with({ type: "halted" }, { type: "failed" }, () => ({
      result: "applied",
      writeKind: "resend",
      recordId: sentTextId,
      addedChanges: [{ recordType: "sent_text_status", recordId: sentTextId }],
      usageEvents: [],
      commit: (receiptId, addChange) => {
        stores.sentText.insertResend(receiptId);
        writeReplyRequest(stores, addChange, {
          sentText,
          receivedAt,
          trigger: { type: "resend", receiptId },
        });
      },
    }))
    .exhaustive();
};

const writeReplyRequest = (
  stores: SentTextKindStores,
  addChange: (change: RecordChangeTarget<AddedRecordType>) => void,
  {
    sentText,
    receivedAt,
    trigger,
  }: { sentText: SentText; receivedAt: Date; trigger: ReplyRequest["trigger"] },
): void => {
  stores.writeReplyEvents(
    (change) => {
      if (change.recordType === "sent_text_status") {
        addChange({ recordType: change.recordType, recordId: change.recordId });
      }
    },
    (writes) => {
      writes.request(createReplyRequest(sentText, receivedAt, stores.latestTimeZone, trigger));
    },
  );
};
