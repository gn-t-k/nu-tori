import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
import { findMealRetryableAt } from "./find-meal-retryable-at";
import type { MealEstimationStatusRecord } from "./meal-estimation-status";

export type MealEstimationStatusRecordStores = Pick<
  RecordKindStores,
  "dish" | "estimation" | "mealEstimationStatus"
>;

export const readMealEstimationStatusRecord = (
  stores: MealEstimationStatusRecordStores,
  mealId: RecordId,
): MealEstimationStatusRecord => {
  const status = computeMealEstimationStatus(stores.mealEstimationStatus, mealId);
  return {
    status,
    retry: match(status)
      .returnType<MealEstimationStatusRecord["retry"]>()
      .with("estimating", () => (isRetrying(stores, mealId) ? { type: "retrying" } : undefined))
      .with("failed", () => findAvailableRetry(stores, mealId))
      .with(
        "awaiting_photos",
        "deferred_to_next_day",
        "awaiting_subscription",
        "estimated",
        "no_dishes",
        () => undefined,
      )
      .exhaustive(),
  };
};

const isRetrying = (stores: MealEstimationStatusRecordStores, mealId: RecordId): boolean =>
  stores.mealEstimationStatus
    .findSchedulesOfMeal(mealId)
    .some(
      (schedule) =>
        schedule.progress === "abandoned" ||
        (schedule.progress === "estimating" && hasFailedAttempt(stores, schedule.estimationId)),
    );

const hasFailedAttempt = (
  { estimation }: Pick<MealEstimationStatusRecordStores, "estimation">,
  estimationId: string,
): boolean => {
  const attempts = estimation.findAttempts(estimationId);
  return attempts.length > 1 || attempts.some(({ ended }) => ended !== undefined);
};

const findAvailableRetry = (
  stores: MealEstimationStatusRecordStores,
  mealId: RecordId,
): MealEstimationStatusRecord["retry"] => {
  const schedules = stores.mealEstimationStatus.findSchedulesOfMeal(mealId);
  return schedules.length > 0 && stores.dish.findIdsOfMeal(mealId).length === 0
    ? { type: "available", retryableAt: findMealRetryableAt(schedules) }
    : undefined;
};
