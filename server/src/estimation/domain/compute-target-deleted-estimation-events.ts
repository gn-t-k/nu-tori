import { findOngoingEstimationIds } from "../../dish-estimation-status/domain/find-ongoing-estimation-ids";
import type { UsageEvent } from "../../domain/usage-event";
import { computeEstimationEndedEvent } from "./compute-estimation-ended-event";
import type { EstimationTarget } from "./estimation-target";

export const computeTargetDeletedEstimationEvents = (
  stores: EstimationEndedEventStores,
  target: EstimationTarget,
  finalStatus: "meal_deleted" | "dish_deleted",
  deletedAt: Date,
): UsageEvent[] =>
  findOngoingEstimationIdsOfTarget(stores, target).map((estimationId) =>
    computeEstimationEndedEvent(stores, {
      estimationId,
      target,
      finalStatus,
      endedAt: deletedAt,
      dishCount: 0,
      ingredients: [],
    }),
  );

const findOngoingEstimationIdsOfTarget = (
  stores: EstimationEndedEventStores,
  target: EstimationTarget,
): string[] => {
  if (target.type === "dish") {
    return findOngoingEstimationIds(stores.dishEstimationStatus.findSchedulesOfDish(target.dishId));
  }
  const estimationId = stores.estimation.findOngoingEstimationIdOfMeal(target.mealId);
  return estimationId === undefined ? [] : [estimationId];
};

type EstimationEndedEventStores = Parameters<typeof computeEstimationEndedEvent>[0];
