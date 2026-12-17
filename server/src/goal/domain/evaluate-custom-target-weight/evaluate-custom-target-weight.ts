import { computeDailyGuide } from "../../../daily-guide/domain/compute-daily-guide";
import type { ComputedDailyGuide } from "../../../daily-guide/domain/computed-daily-guide";
import { computeDailyGuideDifferenceKcal } from "../../../daily-guide/domain/compute-daily-guide-difference-kcal";
import {
  computeTargetWeightLimits,
  hasAcceptedTargetWeight,
} from "../compute-target-weight-limits";
import type { CustomTargetWeightRejectionReason } from "../custom-target-weight-rejection-reason";
import { isOnDirectionSide } from "../is-on-direction-side";
import type { ProposalPace } from "../proposal-pace";
import { roundToTenthKg } from "../round-to-tenth-kg";
import { weeklyPaceRates } from "../weekly-pace-rates";
import type { WeightChangeDirection } from "../weight-change-direction";
import type { WeightChangeGoalInputs } from "../weight-change-goal-inputs";
import { floatingPointTolerance } from "../../../domain/floating-point-tolerance";

export const evaluateCustomTargetWeight = ({
  targetWeightKg: enteredTargetWeightKg,
  ...goal
}: WeightChangeGoalInputs & { targetWeightKg: number }):
  | {
      status: "accepted";
      targetWeightKg: number;
      dailyGuide: ComputedDailyGuide;
      dailyGuideDifferenceKcal: number;
      difficulty: ProposalPace;
    }
  | {
      status: "rejected";
      reason: CustomTargetWeightRejectionReason;
      nearestAcceptedTargetWeightKg: number | undefined;
    } => {
  const { direction, expenditureKcal, startingWeightTrendKg, daysFromStartToDeadline } = goal;
  const targetWeightKg = roundToTenthKg(enteredTargetWeightKg, "round");
  const { gentlestKg, fastestKg, fastestEndReason } = computeTargetWeightLimits(goal);
  const acceptsSomeTargetWeight = hasAcceptedTargetWeight(direction, { gentlestKg, fastestKg });
  if (!isOnDirectionSide({ direction, weightKg: targetWeightKg, comparedWeightKg: gentlestKg })) {
    return {
      status: "rejected",
      reason: "not_on_direction_side",
      nearestAcceptedTargetWeightKg: acceptsSomeTargetWeight ? gentlestKg : undefined,
    };
  }
  if (!isOnDirectionSide({ direction, weightKg: fastestKg, comparedWeightKg: targetWeightKg })) {
    return {
      status: "rejected",
      reason: fastestEndReason,
      nearestAcceptedTargetWeightKg: acceptsSomeTargetWeight ? fastestKg : undefined,
    };
  }
  const dailyGuide = computeDailyGuide({
    expenditureKcal,
    goal: { direction, startingWeightTrendKg, targetWeightKg, daysFromStartToDeadline },
  });
  return {
    status: "accepted",
    targetWeightKg,
    dailyGuide,
    dailyGuideDifferenceKcal: computeDailyGuideDifferenceKcal({
      expenditureKcal,
      dailyGuideEnergyKcal: dailyGuide.energyKcal,
    }),
    difficulty: classifyDifficulty({
      direction,
      weeklyPaceRate:
        (Math.abs(targetWeightKg - startingWeightTrendKg) / daysFromStartToDeadline) *
        (7 / startingWeightTrendKg),
    }),
  };
};

const classifyDifficulty = ({
  direction,
  weeklyPaceRate,
}: {
  direction: WeightChangeDirection;
  weeklyPaceRate: number;
}): ProposalPace => {
  const { gentle, standard } = weeklyPaceRates[direction];
  if (weeklyPaceRate <= gentle * (1 + floatingPointTolerance)) {
    return "gentle";
  }
  return weeklyPaceRate <= standard * (1 + floatingPointTolerance) ? "standard" : "hard";
};
