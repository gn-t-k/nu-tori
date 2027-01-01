import { generateRecordId } from "../../domain/record-id";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { Meal } from "../../meal/domain/meal";
import type { MealPhotoStore } from "../../meal/domain/meal-photo-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { PhotoConversationStore } from "../../photo-conversation/domain/photo-conversation-store";
import type { EstimationScheduleStore } from "./estimation-schedule-store";
import type { EstimationWrites } from "./estimation-writes";

export const scheduleMealEstimation = (
  stores: {
    mealPhoto: MealPhotoStore;
    estimationSchedule: EstimationScheduleStore;
    mealEstimationStatus: MealEstimationStatusStore;
    photoConversation: PhotoConversationStore;
  },
  writes: EstimationWrites,
  meal: Pick<Meal, "id" | "sentTimeZone">,
  now: Date,
  timeZone: string | undefined,
): void => {
  if (
    stores.mealPhoto.hasUnreceivedPhotos(meal.id) ||
    stores.photoConversation.isUnclassified(meal.id) ||
    stores.estimationSchedule.hasScheduleOfMeal(meal.id) ||
    stores.mealEstimationStatus.hasPhotoWaitExpired(meal.id)
  ) {
    return;
  }
  writes.scheduleMeal({
    id: generateRecordId(),
    mealId: meal.id,
    dueAt: now,
    countedOn: computeCalendarDayInTimeZone(now, timeZone ?? meal.sentTimeZone),
  });
};
