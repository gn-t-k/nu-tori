import { R } from "@praha/byethrow";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { generateRecordId } from "../../domain/record-id";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { TokenUsage } from "../../domain/token-usage";
import { scheduleMealEstimation } from "../../estimation/domain/schedule-meal-estimation";
import type { Meal } from "../../meal/domain/meal";
import type {
  ClassificationLabel,
  ConversationProvider,
} from "../../reply/domain/conversation-provider";
import type { LlmCallError } from "../../domain/llm-call-error";
import { createReplyRequest } from "../../reply/domain/create-reply-request";
import type { ReplyRequest } from "../../reply/domain/reply-request";
import type { ReplyWrites } from "../../reply/domain/reply-writes";
import type { ReplyHaltReason } from "../../sent-text-status/domain/sent-text-status";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import type { SubscriptionStatus } from "../../subscription-status/domain/subscription-status";
import { maximumDailyClassifications } from "./maximum-daily-classifications";
import { readClassificationMeals } from "./read-classification-meals";
import type { SentText } from "./sent-text";
import type { SentTextClassification } from "./sent-text-classification";

// 会話・決めかねる・呼び出しの失敗は会話にして返事の依頼を作る（#419 の「読み分け」）
export const classifySentTexts = async (
  writeRecordChanges: RecordChangeWriter,
  stores: ClassificationStores,
  deps: { provider: ConversationProvider },
): Promise<{
  usageEvents: UsageEvent[];
  classifications: ClassificationReport[];
  // 本文を観測に足さない（docs/agents/server-llm.md、ADR-0017）。クレジットが尽きると急増で気づく（#419 の「観測」）
  providerErrors: unknown[];
}> => {
  const usageEvents: UsageEvent[] = [];
  const classifications: ClassificationReport[] = [];
  const providerErrors: unknown[] = [];
  let subscriptionStatus: SubscriptionStatus | undefined;
  for (const { sentText, receivedAt } of stores.sentText.findUnclassified()) {
    const now = new Date();
    const countedOn = computeCalendarDayInTimeZone(
      now,
      findLatestValidTimeZone(stores.latestTimeZone) ?? sentText.timeZone,
    );
    subscriptionStatus ??= readSubscriptionStatus(stores.subscriptionStatus);
    const skipReason = findSkipReason(stores, subscriptionStatus, { countedOn, at: now });
    if (skipReason !== undefined) {
      if (recordSkippedClassification(writeRecordChanges, stores, sentText, skipReason, now)) {
        classifications.push({ result: "conversation", providerResult: "not_called", skipReason });
        usageEvents.push({ name: "sent_text_classification_skipped", reason: skipReason });
      }
      continue;
    }
    stores.sentText.insertClassificationCall({
      id: generateRecordId(),
      sentTextId: sentText.id,
      calledAt: now,
    });
    const { providerResult, usage, providerError } = await askClassification(
      deps.provider,
      stores,
      sentText,
    );
    const result = providerResult === "meal" ? "meal" : "conversation";
    const classifiedAt = new Date();
    if (recordClassification(writeRecordChanges, stores, sentText, result, classifiedAt)) {
      const providerErrorType = providerError?.errorType;
      if (providerError !== undefined) {
        providerErrors.push(providerError.cause ?? providerError);
      }
      classifications.push({ result, providerResult, providerErrorType });
      usageEvents.push({
        name: "sent_text_classified",
        result,
        providerResult,
        usage,
        secondsFromReceivedToClassified: Math.round(
          (classifiedAt.getTime() - receivedAt.getTime()) / 1000,
        ),
        providerErrorType,
      });
    }
  }
  return {
    usageEvents,
    classifications,
    providerErrors,
  };
};

type ClassificationStores = Pick<
  RecordKindStores,
  | "dish"
  | "dishEstimationStatus"
  | "estimationSchedule"
  | "ingredient"
  | "latestTimeZone"
  | "meal"
  | "mealEstimationStatus"
  | "mealPhoto"
  | "photoConversation"
  | "sentText"
  | "sentTextStatus"
  | "subscriptionStatus"
>;

type ClassificationReport =
  | {
      result: SentTextClassification;
      providerResult: ProviderClassification["providerResult"];
      providerErrorType: string | undefined;
    }
  | { result: "conversation"; providerResult: "not_called"; skipReason: ReplyHaltReason };

const findSkipReason = (
  stores: ClassificationStores,
  subscriptionStatus: SubscriptionStatus,
  { countedOn, at }: { countedOn: string; at: Date },
): ReplyHaltReason | undefined => {
  if (isSubscriptionExpired(subscriptionStatus, { countedOn, at })) {
    return "subscription_expired";
  }
  const windowStart = new Date(at.getTime() - 24 * 60 * 60 * 1000);
  if (stores.sentText.countClassificationCallsAfter(windowStart) >= maximumDailyClassifications) {
    return "daily_limit";
  }
  return undefined;
};

type ProviderClassification =
  | { providerResult: ClassificationLabel; usage: TokenUsage; providerError: undefined }
  | { providerResult: "failed"; usage: undefined; providerError: LlmCallError };

const askClassification = async (
  provider: ConversationProvider,
  stores: ClassificationStores,
  sentText: SentText,
): Promise<ProviderClassification> => {
  const classified = await provider.classifySentText({
    body: sentText.body,
    recentMeals: readClassificationMeals(stores, sentText),
  });
  return R.isSuccess(classified)
    ? {
        providerResult: classified.value.label,
        usage: classified.value.usage,
        providerError: undefined,
      }
    : { providerResult: "failed", usage: undefined, providerError: classified.error };
};

const recordSkippedClassification = (
  writeRecordChanges: RecordChangeWriter,
  stores: ClassificationStores,
  sentText: SentText,
  reason: ReplyHaltReason,
  classifiedAt: Date,
): boolean =>
  writeRecordChanges(({ addChange, reply }) => {
    if (stores.sentTextStatus.findClassification(sentText.id) !== undefined) {
      return false;
    }
    stores.sentText.insertClassification({
      sentTextId: sentText.id,
      classifiedAt,
      result: "conversation",
    });
    addChange({ recordType: "sent_text_status", recordId: sentText.id });
    const request = requestReply(stores, reply, sentText, classifiedAt);
    reply.halt({ requestId: request.id, haltedAt: classifiedAt, reason });
    return true;
  });

const requestReply = (
  stores: ClassificationStores,
  reply: ReplyWrites,
  sentText: SentText,
  classifiedAt: Date,
): ReplyRequest => {
  const request = createReplyRequest(
    sentText,
    classifiedAt,
    findLatestValidTimeZone(stores.latestTimeZone),
    {
      type: "classification",
    },
  );
  reply.request(request);
  return request;
};

const recordClassification = (
  writeRecordChanges: RecordChangeWriter,
  stores: ClassificationStores,
  sentText: SentText,
  result: SentTextClassification,
  classifiedAt: Date,
): boolean =>
  writeRecordChanges(({ addChange, estimation, reply }) => {
    if (stores.sentTextStatus.findClassification(sentText.id) !== undefined) {
      return false;
    }
    stores.sentText.insertClassification({ sentTextId: sentText.id, classifiedAt, result });
    addChange({ recordType: "sent_text_status", recordId: sentText.id });
    if (result === "conversation") {
      requestReply(stores, reply, sentText, classifiedAt);
      return true;
    }
    // 推定が決めた時刻は、推定が終わったときに別に書く（#426）
    const meal: Meal = {
      id: generateRecordId(),
      eatenAt: sentText.sentAt,
      eatenAtUtcOffsetSeconds: computeUtcOffsetSeconds(sentText.sentAt, sentText.timeZone),
      sentAt: sentText.sentAt,
      sentTimeZone: sentText.timeZone,
      entryMethod: "written",
      photoIds: [],
      sentTextId: sentText.id,
    };
    stores.meal.insert(meal);
    addChange({ recordType: "meal", recordId: meal.id });
    scheduleMealEstimation(
      stores,
      estimation,
      meal,
      classifiedAt,
      findLatestValidTimeZone(stores.latestTimeZone),
    );
    return true;
  });
