import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

export const mealAwaitsEstimation = (store: MealEstimationStatusStore, mealId: RecordId): boolean =>
  match(computeMealEstimationStatus(store.findSchedulesOfMeal(mealId)))
    .with(
      "awaiting_photos",
      "estimating",
      "deferred_to_next_day",
      "awaiting_subscription",
      () => true,
    )
    .with("estimated", "no_dishes", "failed", () => false)
    .exhaustive();
