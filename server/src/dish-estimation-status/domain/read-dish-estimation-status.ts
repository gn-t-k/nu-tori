import type { RecordId } from "../../domain/record-id";
import { computeDishEstimationStatus } from "./compute-dish-estimation-status";
import type { DishEstimationStatus } from "./dish-estimation-status";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";

export const readDishEstimationStatus = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
): DishEstimationStatus | undefined =>
  computeDishEstimationStatus(store.findSchedulesOfDish(dishId), () =>
    store.findLatestIngredientEnteredAt(dishId),
  );
