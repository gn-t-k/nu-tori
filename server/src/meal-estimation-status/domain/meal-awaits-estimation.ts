import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

// 推定を待っている食事には、料理を足すことも、料理と材料を直すこともできない（#381）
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
