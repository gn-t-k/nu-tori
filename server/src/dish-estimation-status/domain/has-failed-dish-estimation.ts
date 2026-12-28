import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";
import { readDishEstimationStatus } from "./read-dish-estimation-status";

export const hasFailedDishEstimation = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
): boolean =>
  match(readDishEstimationStatus(store, dishId))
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
