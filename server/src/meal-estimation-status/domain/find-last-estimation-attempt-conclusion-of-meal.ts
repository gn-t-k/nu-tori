import type { RecordId } from "../../domain/record-id";
import { sortSchedulesNewestFirst } from "../../estimation/domain/sort-schedules-newest-first";
import type { EstimationEvents } from "../../estimation/domain/estimation-events";
import type { EstimationStore } from "../../estimation/domain/estimation-store";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

export const findLastEstimationAttemptConclusionOfMeal = (
  stores: { mealEstimationStatus: MealEstimationStatusStore; estimation: EstimationStore },
  mealId: RecordId,
): EstimationEvents["attemptResult"]["conclusion"] | undefined => {
  const latest = sortSchedulesNewestFirst(
    stores.mealEstimationStatus.findSchedulesOfMeal(mealId),
  )[0];
  if (latest === undefined || !("estimationId" in latest)) {
    return undefined;
  }
  return stores.estimation
    .findAttempts(latest.estimationId)
    .flatMap(({ ended }) => (ended === undefined ? [] : [ended.conclusion]))
    .at(-1);
};
