import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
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
      .with("estimating", () => (isRetrying(stores, mealId) ? "retrying" : undefined))
      .with("failed", () => (canRetry(stores, mealId) ? "available" : undefined))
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

// 写真が届かないまま期限を過ぎた食事は、予定が無い
const canRetry = (stores: MealEstimationStatusRecordStores, mealId: RecordId): boolean =>
  stores.mealEstimationStatus.findSchedulesOfMeal(mealId).length > 0 &&
  stores.dish.findIdsOfMeal(mealId).length === 0;
