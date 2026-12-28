import type { RecordId } from "../../domain/record-id";
import type { DishStore } from "../../dish/domain/dish-store";
import { createDishEstimationStatusKind } from "../../dish-estimation-status/domain/create-dish-estimation-status-kind";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import { watchCurrentRecords } from "../../domain/watch-current-records";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { MealStore } from "../../meal/domain/meal-store";
import { createMealEstimationStatusKind } from "../../meal-estimation-status/domain/create-meal-estimation-status-kind";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import { computeEstimationEndedEvent } from "./compute-estimation-ended-event";
import type { EstimationEventWriteStore } from "./estimation-event-write-store";
import type { EstimationScheduleStore } from "./estimation-schedule-store";
import type { EstimationStore } from "./estimation-store";
import type { EstimationTarget } from "./estimation-target";
import type { EstimationWrites } from "./estimation-writes";
import type { EstimationAddedRecordType } from "./estimation-added-record-type";

export const openEstimationEventWrites = (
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
): { writes: EstimationWrites; addStatusChanges: () => void } => {
  const mealStatusKind = createMealEstimationStatusKind(stores);
  const dishStatusKind = createDishEstimationStatusKind(stores.dish, stores.dishEstimationStatus);
  const store = stores.estimationEventWrite;
  const statuses = watchCurrentRecords(addChange);
  const rememberMeal = (mealId: RecordId) => {
    statuses.watch(mealStatusKind, mealId);
  };
  const rememberDish = (dishId: RecordId) => {
    statuses.watch(dishStatusKind, dishId);
  };
  const rememberTarget = (target: EstimationTarget) => {
    if (target.type === "meal") {
      rememberMeal(target.mealId);
      return;
    }
    rememberDish(target.dishId);
  };

  const writes: EstimationWrites = {
    scheduleMeal: (schedule) => {
      rememberMeal(schedule.mealId);
      store.insertMealSchedule(schedule);
    },
    scheduleDish: (schedule) => {
      rememberDish(schedule.dishId);
      store.insertDishSchedule(schedule);
    },
    deferToNextDay: ({ scheduleId, target, deferredAt, nextSchedule }) => {
      rememberTarget(target);
      store.insertDeferral({ scheduleId, deferredAt });
      if (target.type === "meal") {
        store.insertMealSchedule({ ...nextSchedule, mealId: target.mealId });
        return;
      }
      store.insertDishSchedule({
        ...nextSchedule,
        dishId: target.dishId,
        addition: target.addition,
      });
    },
    hold: ({ target, ...hold }) => {
      rememberTarget(target);
      store.insertHold(hold);
    },
    beginEstimation: ({ target, ...estimation }) => {
      rememberTarget(target);
      store.insertEstimation(estimation);
    },
    beginAttempt: ({ target, ...attempt }) => {
      rememberTarget(target);
      store.insertAttempt(attempt);
    },
    recordAttemptResult: ({ target, ...attemptResult }) => {
      if (target !== undefined) {
        rememberTarget(target);
      }
      store.insertAttemptResult(attemptResult);
    },
    complete: ({ target, dishCount, ingredients, ...completion }) => {
      rememberTarget(target);
      const result = dishCount === 0 ? "no_dishes" : "estimated";
      store.insertCompletion({ ...completion, result });
      const ended = computeEstimationEndedEvent(stores, {
        estimationId: completion.estimationId,
        target,
        finalStatus: result,
        endedAt: completion.completedAt,
        dishCount,
        ingredients,
      });
      if (target.type === "dish" && target.addition !== undefined && result === "estimated") {
        store.removeIngredientAdditions(target.dishId);
      }
      return ended;
    },
    abandon: ({ target, ...abandonment }) => {
      rememberTarget(target);
      store.insertAbandonment(abandonment);
      return computeEstimationEndedEvent(stores, {
        estimationId: abandonment.estimationId,
        target,
        finalStatus: "failed",
        endedAt: abandonment.abandonedAt,
        dishCount: 0,
        ingredients: [],
      });
    },
    estimateMealEatenAt: (estimation) => {
      store.insertMealEatenAtEstimation(estimation);
    },
    recordCreatedMeal: (createdMeal) => {
      rememberMeal(createdMeal.mealId);
      store.insertCreatedMeal(createdMeal);
    },
  };

  return { writes, addStatusChanges: statuses.addChanges };
};
