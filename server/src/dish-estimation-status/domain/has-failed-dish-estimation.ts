import { match } from "ts-pattern";
import type { DishEstimationStatus } from "./dish-estimation-status";

export const hasFailedDishEstimation = (status: DishEstimationStatus | undefined): boolean =>
  match(status)
    .with({ status: "no_dishes" }, { status: "failed" }, () => true)
    .with(
      { status: "estimated" },
      { status: "estimating" },
      { status: "deferred_to_next_day" },
      { status: "awaiting_subscription" },
      ({ ingredientAddition }) => ingredientAddition?.failed === true,
    )
    .with(undefined, () => false)
    .exhaustive();
