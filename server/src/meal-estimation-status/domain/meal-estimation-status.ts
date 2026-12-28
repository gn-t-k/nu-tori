import { match } from "ts-pattern";
import type { ScheduledEstimationStatus } from "../../estimation/domain/scheduled-estimation-status";

export type MealEstimationStatus = "awaiting_photos" | ScheduledEstimationStatus;

export type MealEstimationStatusRecord = {
  status: MealEstimationStatus;
  retry: { type: "retrying" } | { type: "available"; retryableAt: Date | undefined } | undefined;
};

export const isAwaitingMealEstimation = (status: MealEstimationStatus): boolean =>
  match(status)
    .with(
      "awaiting_photos",
      "estimating",
      "deferred_to_next_day",
      "awaiting_subscription",
      () => true,
    )
    .with("estimated", "no_dishes", "failed", () => false)
    .exhaustive();
