import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { UsageEvent } from "../../domain/usage-event";
import type { MealStore } from "../../meal/domain/meal-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { EstimationTarget } from "./estimation-target";
import { findDishEstimationOrigin } from "./find-dish-estimation-origin";
import { findMealEstimationTrigger } from "./find-meal-estimation-trigger";
import { findReceivedAtOfEstimation } from "./find-received-at-of-estimation";

export const findEstimationOrigin = (
  stores: {
    mealEstimationStatus: MealEstimationStatusStore;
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
        receivedAt: findReceivedAtOfEstimation(
          stores.mealEstimationStatus.findSchedulesOfMeal(target.mealId),
          estimationId,
        ),
      }
    : findDishEstimationOrigin(stores, target.dishId, estimationId);
