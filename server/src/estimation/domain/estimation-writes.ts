import type { UsageEvent } from "../../domain/usage-event";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { EstimationEvents } from "./estimation-events";
import type { EstimationTarget } from "./estimation-target";

export type EstimationWrites = {
  scheduleMeal: (schedule: EstimationEvents["schedule"]) => void;
  scheduleDish: (schedule: EstimationEvents["dishSchedule"]) => void;
  deferToNextDay: (
    deferral: EstimationEvents["deferral"] & {
      target: EstimationTarget;
      nextSchedule: { id: string; dueAt: Date; countedOn: string };
    },
  ) => void;
  hold: (hold: EstimationEvents["hold"] & { target: EstimationTarget }) => void;
  beginEstimation: (
    estimation: EstimationEvents["estimation"] & { target: EstimationTarget },
  ) => void;
  beginAttempt: (attempt: EstimationEvents["attempt"] & { target: EstimationTarget }) => void;
  recordAttemptResult: (
    attemptResult: EstimationEvents["attemptResult"] & { target: EstimationTarget | undefined },
  ) => void;
  complete: (
    completion: Omit<EstimationEvents["completion"], "result"> & {
      target: EstimationTarget;
      dishCount: number;
      ingredients: readonly Pick<Ingredient, "nutrientSource">[];
    },
  ) => UsageEvent;
  abandon: (
    abandonment: EstimationEvents["abandonment"] & { target: EstimationTarget },
  ) => UsageEvent;
  // 1つの推定が時刻を決めるのは、その推定の予定のつなぎの食事だけ（#419 の設計判断 40）
  estimateMealEatenAt: (estimation: EstimationEvents["mealEatenAtEstimation"]) => void;
  recordCreatedMeal: (createdMeal: EstimationEvents["createdMeal"]) => void;
};
