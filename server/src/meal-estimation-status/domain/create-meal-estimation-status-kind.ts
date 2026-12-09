import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { MealStore } from "../../meal/domain/meal-store";
import { computeMealEstimationStatus } from "./compute-meal-estimation-status";
import type { MealEstimationStatus } from "./meal-estimation-status";
import type { MealEstimationStatusStore } from "./meal-estimation-status-store";

export const createMealEstimationStatusKind = (
  mealStore: MealStore,
  store: MealEstimationStatusStore,
): RecordKind<"meal_estimation_status", never, MealEstimationStatus> =>
  createServerOnlyKind({
    name: "meal_estimation_status",
    whenGone: "deletion_mark",
    parent: {
      exists: (mealId) => mealStore.find(mealId) !== undefined,
      hasDeletion: mealStore.hasDeletion,
    },
    find: (mealId) => computeMealEstimationStatus(store.findSchedulesOfMeal(mealId)),
  });
