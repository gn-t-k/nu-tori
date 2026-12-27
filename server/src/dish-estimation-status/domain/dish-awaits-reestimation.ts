import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";
import { readDishEstimationStatus } from "./read-dish-estimation-status";

// 推定し直しを待っている料理は、消すことしかできない（#381）
export const dishAwaitsReestimation = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
): boolean =>
  match(readDishEstimationStatus(store, dishId)?.status)
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", () => true)
    .with("estimated", "no_dishes", "failed", undefined, () => false)
    .exhaustive();
