import type { RecordId } from "../../domain/record-id";
import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";

export type MealEstimationStatusStore = {
  findSchedulesOfMeal: (mealId: RecordId) => EstimationSchedule[];
  isRecordedWithoutEstimation: (mealId: RecordId) => boolean;
  hasPhotoWaitExpired: (mealId: RecordId) => boolean;
};
