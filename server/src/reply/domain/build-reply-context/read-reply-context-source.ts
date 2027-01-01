import { type DaySituationSource, readDaySituationSource } from "../../../day-situation/domain";
import { computeUtcOffsetSeconds } from "../../../domain/compute-utc-offset-seconds";
import { computeCalendarDayInTimeZone } from "../../../domain/compute-calendar-day-in-time-zone";
import type { RecordKindStores } from "../../../domain/record-kind-stores";
import { millisecondsPerDay } from "../../../domain/milliseconds-per-day";
import { readMealsSentBy } from "../../../meal/domain/read-meals-sent-by";
import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import { readSentTextRecord } from "../../../sent-text/domain/read-sent-text-record";
import type { SentText } from "../../../sent-text/domain/sent-text";
import { computeDailyRepresentativeWeights } from "../../../weight-record/domain/compute-daily-representative-weights";
import type { WeightRecord } from "../../../weight-record/domain/weight-record";
import { readWeightTrend } from "../../../weight-trend/domain/read-weight-trend";
import type { ReplyContextSource } from "./reply-context-source";
import { replyContextSpan } from "./reply-context-span";

export const readReplyContextSource = (
  stores: Pick<
    RecordKindStores,
    | "sentText"
    | "reply"
    | "aiUtterance"
    | "meal"
    | "mealFeedback"
    | "mealEstimationStatus"
    | "dish"
    | "dishEstimationStatus"
    | "ingredient"
    | "weightRecord"
    | "goal"
    | "dailyGuide"
    | "expenditureEstimate"
    | "weeklyReview"
    | "personalNote"
    | "photoConversation"
  >,
  sentText: SentText,
  now: Date,
): ReplyContextSource => {
  const from = new Date(sentText.sentAt.getTime() - sourceDays * millisecondsPerDay);
  const today = computeCalendarDayInTimeZone(sentText.sentAt, sentText.timeZone);
  const meals = readMealsSentBy(stores, sentText.sentAt, sourceDays);
  return {
    sentText: readSentTextRecord(stores, sentText),
    showsMealCorrections: stores.sentText.hasMealCorrectionRequest(sentText.id),
    sentTexts: stores.sentText.findSentSince(from).map((other) => ({
      sentText: readSentTextRecord(stores, other),
      replyRequest: stores.reply.hasRequest(other.id)
        ? { aiUtterance: stores.aiUtterance.findOfSentText(other.id) }
        : undefined,
    })),
    answeredAiUtterance: findAnsweredAiUtterance(stores, sentText),
    meals,
    userEdits: stores.meal.findUserEdits(meals.map(({ meal }) => meal.id)),
    daySource: readDaySourceSentBy(stores, sentText),
    mealFeedbacks: stores.mealFeedback.findWrittenSince(from),
    weightRecords: readWeightRecords(stores, from, now),
    weightTrend: readWeightTrend(stores.weightRecord),
    weightRecordDays: computeDailyRepresentativeWeights(
      stores.weightRecord.findAllInMeasuredOrder(),
    ).map(({ calendarDay }) => calendarDay),
    goals: stores.goal.findAll(),
    dailyGuides: stores.dailyGuide.findAll(),
    expenditureEstimates: stores.expenditureEstimate.findEffectiveOnOrBefore(today),
    latestWeeklyReview: stores.weeklyReview.findLatestEffectiveOnOrBefore(today),
    personalNotes: stores.personalNote.findAll(),
  };
};

// 返事は送った順に届くとは限らず、続けて送ることもあるので、使う人が見てから書いた返事だけを「答えた返事」にする（#1553）
const findAnsweredAiUtterance = (
  stores: Pick<RecordKindStores, "aiUtterance" | "sentText">,
  { id, sentAt }: SentText,
): AiUtterance | undefined => {
  const receivedAt = stores.sentText.findReceivedAt(id);
  const latest = stores.aiUtterance.findLatestReply();
  const hasLaterSentText = stores.sentText
    .findSentSince(sentAt)
    .some((other) => other.sentAt.getTime() > sentAt.getTime());
  return receivedAt !== undefined &&
    latest !== undefined &&
    latest.repliedAt.getTime() < receivedAt.getTime() &&
    !hasLaterSentText
    ? latest.aiUtterance
    : undefined;
};

const sourceDays = Math.max(
  replyContextSpan.previousDayCount + 2,
  Math.ceil(replyContextSpan.windowHours / 24),
);

const readDaySourceSentBy = (
  stores: Parameters<typeof readDaySituationSource>[0],
  { sentAt, timeZone }: SentText,
): DaySituationSource => {
  const day = readDaySituationSource(
    stores,
    { at: sentAt, utcOffsetSeconds: computeUtcOffsetSeconds(sentAt, timeZone) },
    sentAt,
  );
  return { ...day, meals: day.meals.filter((meal) => meal.sentAt.getTime() <= sentAt.getTime()) };
};

const readWeightRecords = (
  stores: Pick<RecordKindStores, "weightRecord">,
  from: Date,
  now: Date,
): WeightRecord[] => {
  const lastId = stores.weightRecord.findAllInMeasuredOrder().at(-1)?.id;
  const ids = new Set([
    ...stores.weightRecord
      .findMeasuredBetween(from, new Date(now.getTime() + 1))
      .map(({ id }) => id),
    ...(lastId === undefined ? [] : [lastId]),
  ]);
  return [...ids].flatMap((id) => {
    const record = stores.weightRecord.find(id);
    return record === undefined ? [] : [record];
  });
};
