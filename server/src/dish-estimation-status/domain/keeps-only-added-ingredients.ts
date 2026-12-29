import type { DishEstimationStatus } from "./dish-estimation-status";

export const keepsOnlyAddedIngredients = (
  status: DishEstimationStatus | undefined,
  ingredientCount: number,
): boolean =>
  ingredientCount > 0 && (status?.status === "failed" || status?.status === "no_dishes");
