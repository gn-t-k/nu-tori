import { match } from "ts-pattern";
import { remembersFromConversation } from "../../account-settings/domain/remembers-from-conversation";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { CurrentRecord } from "../../domain/sync-ledger/current-record";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import { scheduleMealEstimation } from "../../estimation/domain/schedule-meal-estimation";
import type { Meal } from "../../meal/domain/meal";
import { isPhotoMealEntryMethod } from "../../meal/domain/meal-entry-method";
import {
  type MealDeletionChangeType,
  type MealDeletionStores,
  planMealDeletion,
} from "../../meal/domain/plan-meal-deletion";
import type { SyncRequestContext } from "../../domain/sync-request-context";
import { createReplyRequest } from "../../reply/domain/create-reply-request";
import type { ReplyRequest } from "../../reply/domain/reply-request";
import { computeSentTextReplyStatus } from "../../sent-text-status/domain/compute-sent-text-reply-status";
import { isAcceptableSentTextBody } from "./is-acceptable-sent-text-body";
import { readSentTextRecord } from "./read-sent-text-record";
import type { SentText } from "./sent-text";
import type { SentTextRecord } from "./sent-text-record";
import { type SentTextWrite, sentTextWriteTypes } from "./sent-text-write";

export const createSentTextKind = (
  stores: SentTextKindStores,
  request: SyncRequestContext,
): RecordKind<"sent_text", SentTextWrite, SentTextRecord, AddedRecordType> => ({
  name: "sent_text",
  writes: {
    isWrite: (write): write is SentTextWrite => sentTextWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "create_sent_text" }, (create) => decideCreate(stores, create))
        .with({ type: "resend_sent_text_as_conversation" }, ({ sentTextId }) =>
          decideResendAsConversation(stores, sentTextId, request),
        )
        .with({ type: "resend_sent_text" }, ({ sentTextId }) =>
          decideResend(stores, sentTextId, request),
        )
        .with({ type: "record_photo_conversation_as_meal" }, ({ sentTextId }) =>
          decideRecordPhotosAsMeal(stores, sentTextId, request),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: (recordId): CurrentRecord<SentTextRecord> => {
    const sentText = stores.sentText.find(recordId);
    return sentText === undefined
      ? { status: "absent" }
      : {
          status: "value",
          value: readSentTextRecord(stores, sentText),
        };
  },
});

type AddedRecordType = "sent_text_status" | "meal" | MealDeletionChangeType;

type SentTextKindStores = MealDeletionStores &
  Pick<
    RecordKindStores,
    | "accountSettings"
    | "estimationSchedule"
    | "mealPhoto"
    | "personalNoteReading"
    | "sentText"
    | "sentTextStatus"
    | "writeEstimationEvents"
    | "writeReplyEvents"
  >;

const decideCreate = (
  stores: SentTextKindStores,
  {
    sentText,
    requestsPersonalNoteReading,
    showsMealCorrections,
  }: Extract<SentTextWrite, { type: "create_sent_text" }>,
): WriteDecision<AddedRecordType> => {
  if (!isAcceptableSentTextBody(sentText.body)) {
    return rejectWrite("create", sentText.id, "out_of_range");
  }
  // 知らないタイムゾーンは invalid_time_zone でなく out_of_range にする（#419 の「受け付ける値」）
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
      if (requestsPersonalNoteReading && remembersFromConversation(stores.accountSettings.find())) {
        stores.personalNoteReading.insertRequest(sentText.id);
      }
      if (showsMealCorrections) {
        stores.sentText.insertMealCorrectionRequest(sentText.id);
      }
    },
  };
};

// 推定の行は消さないので、使った推定の回数は戻らない（#419 の「会話として送り直す」）
const decideResendAsConversation = (
  stores: SentTextKindStores,
  sentTextId: RecordId,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  const sentText = stores.sentText.find(sentTextId);
  if (sentText === undefined) {
    return rejectWrite("resend_as_conversation", sentTextId, "record_not_found");
  }
  const classification = stores.sentTextStatus.findClassification(sentTextId);
  if (classification === undefined) {
    return rejectWrite("resend_as_conversation", sentTextId, "not_classified_as_meal");
  }
  // 2台目の端末から押した・2回目の書き込み。望みはもう叶っているので、行も変更も足さない（#419 の設計判断 29）
  if (classification === "conversation") {
    return { result: "unchanged", writeKind: "resend_as_conversation", recordId: sentTextId };
  }
  const mealIds = stores.sentText.findMealIdsInSentEatenOrder(sentTextId);
  if (
    mealIds.some((mealId) => isPhotoMealEntryMethod(stores.meal.find(mealId)?.entryMethod ?? ""))
  ) {
    return rejectWrite("resend_as_conversation", sentTextId, "not_classified_as_meal");
  }
  const deletions = mealIds.map((mealId) => ({
    mealId,
    plan: planMealDeletion(stores, mealId, request.receivedAt),
  }));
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
        plan.commit(receiptId, addChange, () => {
          stores.sentText.insertConversationResendMealDeletion(receiptId, mealId);
        });
      }
      writeReplyRequest(stores, addChange, {
        sentText,
        request,
        trigger: { type: "conversation_resend", receiptId },
      });
    },
  };
};

// 回数は新しい依頼の数える日でまた数えるので、回数切れの文章も翌日に送り直せば通る（#419 の「作れなかった・回数切れ」）
const decideResend = (
  stores: SentTextKindStores,
  sentTextId: RecordId,
  request: SyncRequestContext,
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
          request,
          trigger: { type: "resend", receiptId },
        });
      },
    }))
    .exhaustive();
};

const decideRecordPhotosAsMeal = (
  stores: SentTextKindStores,
  sentTextId: RecordId,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  const sentText = stores.sentText.find(sentTextId);
  const sentMeals = stores.photoConversation.findMealsInEatenOrder(sentTextId);
  if (sentText === undefined || sentMeals.length === 0) {
    return rejectWrite("record_as_meal", sentTextId, "record_not_found");
  }
  const meals = sentMeals
    .filter(({ photoIds }) =>
      photoIds.every((photoId) => stores.mealPhoto.findMealIdOfPhoto(photoId) === undefined),
    )
    .map((sentMeal): Meal => ({
      ...sentMeal,
      id: generateRecordId(),
      sentAt: sentText.sentAt,
      sentTimeZone: sentText.timeZone,
      sentTextId: sentText.body === "" ? undefined : sentTextId,
    }));
  if (meals.length === 0) {
    return { result: "unchanged", writeKind: "record_as_meal", recordId: sentTextId };
  }
  return {
    result: "applied",
    writeKind: "record_as_meal",
    recordId: sentTextId,
    addedChanges: meals.flatMap(({ id }) => [
      { recordType: "meal" as const, recordId: id },
      { recordType: "meal_estimation_status" as const, recordId: id },
    ]),
    usageEvents: [{ name: "conversation_photos_recorded_as_meal", mealCount: meals.length }],
    commit: (_receiptId, addChange) => {
      for (const meal of meals) {
        stores.meal.insert(meal);
      }
      stores.writeEstimationEvents(addChange, (writes) => {
        for (const meal of meals) {
          scheduleMealEstimation(stores, writes, meal, request.receivedAt, request.timeZone);
        }
      });
    },
  };
};

const writeReplyRequest = (
  stores: SentTextKindStores,
  addChange: (change: RecordChangeTarget<AddedRecordType>) => void,
  {
    sentText,
    request,
    trigger,
  }: { sentText: SentText; request: SyncRequestContext; trigger: ReplyRequest["trigger"] },
): void => {
  stores.writeReplyEvents(
    (change) => {
      if (change.recordType === "sent_text_status") {
        addChange({ recordType: change.recordType, recordId: change.recordId });
      }
    },
    (writes) => {
      writes.request(createReplyRequest(sentText, request.receivedAt, request.timeZone, trigger));
    },
  );
};
