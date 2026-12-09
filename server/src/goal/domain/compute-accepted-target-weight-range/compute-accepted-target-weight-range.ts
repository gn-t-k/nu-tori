import {
  computeTargetWeightLimits,
  hasAcceptedTargetWeight,
} from "../compute-target-weight-limits";
import type { FastestEndReason } from "../fastest-end-reason";
import type { WeightChangeGoalInputs } from "../weight-change-goal-inputs";

export const computeAcceptedTargetWeightRange = (
  goal: WeightChangeGoalInputs,
):
  | {
      minimumKg: number;
      maximumKg: number;
      fastestEndReason: FastestEndReason;
    }
  | undefined => {
  const { gentlestKg, fastestKg, fastestEndReason } = computeTargetWeightLimits(goal);
  return hasAcceptedTargetWeight(goal.direction, { gentlestKg, fastestKg })
    ? {
        minimumKg: Math.min(gentlestKg, fastestKg),
        maximumKg: Math.max(gentlestKg, fastestKg),
        fastestEndReason,
      }
    : undefined;
};
