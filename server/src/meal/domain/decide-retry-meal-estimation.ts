import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { SyncRequestContext } from "../../domain/sync-request-context";
import type { EstimationAddedRecordType } from "../../estimation/domain/estimation-added-record-type";
import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";
import { sortSchedulesNewestFirst } from "../../estimation/domain/sort-schedules-newest-first";
import { readMealEstimationStatusRecord } from "../../meal-estimation-status/domain/read-meal-estimation-status-record";

const maximumRecentRetries = 3;
const recentRetryWindowMs = 10 * 60 * 1000;

export const decideRetryMealEstimation = (
  stores: Pick<
    RecordKindStores,
    "dish" | "estimation" | "meal" | "mealEstimationStatus" | "writeEstimationEvents"
  >,
  mealId: RecordId,
  { receivedAt, timeZone }: SyncRequestContext,
): WriteDecision<EstimationAddedRecordType> => {
  if (stores.meal.hasDeletion(mealId)) {
    return { result: "ignored_tombstone", writeKind: "retry_estimation", recordId: mealId };
  }
  const meal = stores.meal.find(mealId);
  if (meal === undefined) {
    return rejectWrite("retry_estimation", mealId, "record_not_found");
  }
  const statusChange = { recordType: "meal_estimation_status" as const, recordId: mealId };
  const canRetry = readMealEstimationStatusRecord(stores, mealId).retry === "available";
  if (
    canRetry &&
    countRetriesAfter(
      stores.mealEstimationStatus.findSchedulesOfMeal(mealId),
      new Date(receivedAt.getTime() - recentRetryWindowMs),
    ) >= maximumRecentRetries
  ) {
    return {
      ...rejectWrite("retry_estimation", mealId, "retried_too_often"),
      redeliveredChanges: [statusChange],
    };
  }
  // 端末は「推定し直しています」を先に当てているので、やり直さないときも unchanged にせず、今の状態を届け直す
  return {
    result: "applied",
    writeKind: "retry_estimation",
    recordId: mealId,
    addedChanges: [statusChange],
    usageEvents: [],
    commit: (_receiptId, addChange) => {
      if (!canRetry) {
        return;
      }
      stores.writeEstimationEvents(addChange, (writes) => {
        writes.scheduleMeal({
          id: generateRecordId(),
          mealId,
          dueAt: receivedAt,
          countedOn: computeCalendarDayInTimeZone(receivedAt, timeZone ?? meal.sentTimeZone),
        });
      });
    },
  };
};

const countRetriesAfter = (schedules: readonly EstimationSchedule[], after: Date): number =>
  sortSchedulesNewestFirst(schedules).filter(
    ({ dueAt }, index, sorted) => dueAt > after && sorted[index + 1]?.progress === "abandoned",
  ).length;
