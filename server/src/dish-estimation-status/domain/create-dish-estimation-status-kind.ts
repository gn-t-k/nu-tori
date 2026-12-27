import type { DishStore } from "../../dish/domain/dish-store";
import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { DishEstimationStatus } from "./dish-estimation-status";
import type { DishEstimationStatusStore } from "./dish-estimation-status-store";
import { readDishEstimationStatus } from "./read-dish-estimation-status";

export const createDishEstimationStatusKind = (
  dishStore: DishStore,
  store: DishEstimationStatusStore,
): RecordKind<"dish_estimation_status", never, DishEstimationStatus> =>
  createServerOnlyKind({
    name: "dish_estimation_status",
    whenGone: "deletion_mark",
    parent: { exists: dishStore.exists, hasDeletion: dishStore.hasDeletion },
    find: (dishId) => readDishEstimationStatus(store, dishId),
  });
