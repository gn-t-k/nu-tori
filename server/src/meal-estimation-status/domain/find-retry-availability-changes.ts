import type { RecordId } from "../../domain/record-id";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

export const findRetryAvailabilityChanges = (
  stores: { mealEstimationStatus: MealEstimationStatusStore },
  mealId: RecordId,
): RecordChangeTarget<"meal_estimation_status">[] =>
  computeMealEstimationStatus(stores.mealEstimationStatus, mealId) === "failed"
    ? [{ recordType: "meal_estimation_status", recordId: mealId }]
    : [];
