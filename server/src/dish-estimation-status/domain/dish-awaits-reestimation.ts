import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";

// 推定し直しを待っている料理は、消すことしかできない（#381）
export const dishAwaitsReestimation = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
): boolean =>
  match(computeEstimationStatus(store.findSchedulesOfDish(dishId)))
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", () => true)
    .with("estimated", "no_dishes", "failed", undefined, () => false)
    .exhaustive();
