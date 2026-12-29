import { match } from "ts-pattern";
import type { DishEstimationStatus } from "./dish-estimation-status";

// 推定し直しを待っている料理は、消すことしかできない（#381）
export const dishAwaitsReestimation = (status: DishEstimationStatus | undefined): boolean =>
  match(status?.status)
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", () => true)
    .with("estimated", "no_dishes", "failed", undefined, () => false)
    .exhaustive();
