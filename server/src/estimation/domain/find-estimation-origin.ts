import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { UsageEvent } from "../../domain/usage-event";
import type { MealStore } from "../../meal/domain/meal-store";
import type { EstimationScheduleStore } from "./estimation-schedule-store";
import type { EstimationTarget } from "./estimation-target";
import { findDishEstimationOrigin } from "./find-dish-estimation-origin";
import { findMealEstimationTrigger } from "./find-meal-estimation-trigger";
import { findMealReceivedAt } from "./find-meal-received-at";

export const findEstimationOrigin = (
  stores: {
    estimationSchedule: EstimationScheduleStore;
    dishEstimationStatus: DishEstimationStatusStore;
    dish: DishStore;
    meal: MealStore;
  },
  target: EstimationTarget,
  estimationId: string,
): {
  trigger: Extract<UsageEvent, { name: "estimation_ended" }>["trigger"];
  receivedAt: Date;
} =>
  target.type === "meal"
    ? {
        trigger: findMealEstimationTrigger(stores.meal, target.mealId),
        receivedAt: findMealReceivedAt(stores.estimationSchedule, target.mealId),
      }
    : findDishEstimationOrigin(stores, target.dishId, estimationId);
