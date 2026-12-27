import { findReceivedAtOfEstimation } from "../../dish-estimation-status/domain/find-received-at-of-estimation";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { RecordId } from "../../domain/record-id";
import type { DishStore } from "../../dish/domain/dish-store";

export const findDishEstimationOrigin = (
  stores: { dishEstimationStatus: DishEstimationStatusStore; dish: DishStore },
  dishId: RecordId,
  estimationId: string,
): { trigger: "dish_added" | "dish_renamed" | "ingredient_added"; receivedAt: Date } => {
  const schedules = stores.dishEstimationStatus.findSchedulesOfDish(dishId);
  const isAddition = schedules.some(
    (schedule) =>
      "estimationId" in schedule &&
      schedule.estimationId === estimationId &&
      schedule.addition !== undefined,
  );
  const receivedAt = findReceivedAtOfEstimation(schedules, estimationId);
  if (isAddition) {
    return { trigger: "ingredient_added", receivedAt };
  }
  const startsFromFirstSchedule = schedules.every(
    ({ dueAt }) => dueAt.getTime() >= receivedAt.getTime(),
  );
  return {
    trigger:
      startsFromFirstSchedule && stores.dish.wasAddedByUser(dishId) ? "dish_added" : "dish_renamed",
    receivedAt,
  };
};
