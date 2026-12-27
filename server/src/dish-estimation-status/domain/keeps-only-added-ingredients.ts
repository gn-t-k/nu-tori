import type { RecordId } from "../../domain/record-id";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";
import { readDishEstimationStatus } from "./read-dish-estimation-status";

export const keepsOnlyAddedIngredients = (
  store: DishEstimationStatusStore,
  dishId: RecordId,
  ingredientCount: number,
): boolean => {
  const status = readDishEstimationStatus(store, dishId)?.status;
  return ingredientCount > 0 && (status === "failed" || status === "no_dishes");
};
