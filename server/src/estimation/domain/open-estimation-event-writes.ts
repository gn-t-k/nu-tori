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
import { usualDishesRecordId } from "../../usual-dishes/domain/usual-dishes-record-id";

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
  addChange: (
    change: RecordChangeTarget<
      "meal_estimation_status" | "dish_estimation_status" | "usual_dishes"
    >,
  ) => void,
): { writes: EstimationWrites; addChanges: () => void } => {
  const mealStatusKind = createMealEstimationStatusKind(stores.meal, stores.mealEstimationStatus);
  const dishStatusKind = createDishEstimationStatusKind(stores.dish, stores.dishEstimationStatus);
  const store = stores.estimationEventWrite;
  const statuses = watchCurrentRecords(addChange);
  // 推定の結果を当てると料理の中身が決まり、いつもの料理の候補が変わりうる。いつもの料理は端末の書き込みの外で変わるので、ここで足す（#1254）
  let completed = false;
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
      store.insertDishSchedule({ ...nextSchedule, dishId: target.dishId });
    },
    hold: ({ target, ...hold }) => {
      rememberTarget(target);
      store.insertHold(hold);
    },
    beginEstimation: ({ target, ...estimation }) => {
      rememberTarget(target);
      store.insertEstimation(estimation);
    },
    beginAttempt: (attempt) => {
      store.insertAttempt(attempt);
    },
    recordAttemptResult: (attemptResult) => {
      store.insertAttemptResult(attemptResult);
    },
    complete: ({ target, dishCount, ingredients, ...completion }) => {
      rememberTarget(target);
      const result = dishCount === 0 ? "no_dishes" : "estimated";
      store.insertCompletion({ ...completion, result });
      completed = true;
      return computeEstimationEndedEvent(stores, {
        estimationId: completion.estimationId,
        target,
        finalStatus: result,
        endedAt: completion.completedAt,
        dishCount,
        ingredients,
      });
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

  return {
    writes,
    addChanges: () => {
      statuses.addChanges();
      if (completed) {
        addChange({ recordType: "usual_dishes", recordId: usualDishesRecordId });
      }
    },
  };
};
