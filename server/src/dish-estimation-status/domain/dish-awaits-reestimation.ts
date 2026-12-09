import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";

export const dishAwaitsReestimation = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
): boolean =>
  match(computeEstimationStatus(store.findSchedulesOfDish(dishId)))
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", () => true)
    .with("estimated", "no_dishes", "failed", undefined, () => false)
    .exhaustive();
