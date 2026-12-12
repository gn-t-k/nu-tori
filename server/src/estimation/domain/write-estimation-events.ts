import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { MealStore } from "../../meal/domain/meal-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { EstimationEventWriteStore } from "./estimation-event-write-store";
import type { EstimationScheduleStore } from "./estimation-schedule-store";
import type { EstimationStore } from "./estimation-store";
import type { EstimationWrites } from "./estimation-writes";
import { openEstimationEventWrites } from "./open-estimation-event-writes";
import type { EstimationAddedRecordType } from "./estimation-added-record-type";

export const writeEstimationEvents = <T>(
  stores: {
    meal: MealStore;
    mealEstimationStatus: MealEstimationStatusStore;
    dish: DishStore;
    dishEstimationStatus: DishEstimationStatusStore;
    estimationEventWrite: EstimationEventWriteStore;
    estimation: EstimationStore;
    estimationSchedule: EstimationScheduleStore;
  },
  addChange: (change: RecordChangeTarget<EstimationAddedRecordType>) => void,
  run: (writes: EstimationWrites) => T,
): T => {
  const { writes, addStatusChanges } = openEstimationEventWrites(stores, addChange);
  const result = run(writes);
  addStatusChanges();
  return result;
};
