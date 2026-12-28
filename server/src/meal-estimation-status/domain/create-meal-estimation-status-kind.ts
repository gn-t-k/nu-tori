import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { MealStore } from "../../meal/domain/meal-store";
import type { MealEstimationStatusRecord } from "./meal-estimation-status";
import {
  type MealEstimationStatusRecordStores,
  readMealEstimationStatusRecord,
} from "./read-meal-estimation-status-record";

export const createMealEstimationStatusKind = (
  stores: MealEstimationStatusRecordStores & { meal: MealStore },
): RecordKind<"meal_estimation_status", never, MealEstimationStatusRecord> =>
  createServerOnlyKind({
    name: "meal_estimation_status",
    whenGone: "deletion_mark",
    parent: {
      exists: (mealId) => stores.meal.find(mealId) !== undefined,
      hasDeletion: stores.meal.hasDeletion,
    },
    find: (mealId) => readMealEstimationStatusRecord(stores, mealId),
  });
