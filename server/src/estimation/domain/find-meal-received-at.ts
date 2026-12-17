import type { RecordId } from "../../domain/record-id";
import type { EstimationScheduleStore } from "./estimation-schedule-store";

export const findMealReceivedAt = (store: EstimationScheduleStore, mealId: RecordId): Date => {
  const receivedAt = store.findEarliestDueAtOfMeal(mealId);
  if (receivedAt === undefined) {
    throw new Error(`推定を始めた食事に予定が無い: ${mealId}`);
  }
  return receivedAt;
};
