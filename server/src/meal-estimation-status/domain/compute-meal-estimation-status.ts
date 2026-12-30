import type { RecordId } from "../../domain/record-id";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { MealEstimationStatus } from "./meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

export const computeMealEstimationStatus = (
  store: MealEstimationStatusStore,
  mealId: RecordId,
): MealEstimationStatus =>
  store.isRecordedWithoutEstimation(mealId)
    ? "estimated"
    : (computeEstimationStatus(store.findSchedulesOfMeal(mealId)) ??
      (store.hasPhotoWaitExpired(mealId) ? "failed" : "awaiting_photos"));
