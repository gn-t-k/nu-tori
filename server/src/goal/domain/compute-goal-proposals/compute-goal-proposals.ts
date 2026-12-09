import { computeDailyGuide } from "../../../daily-guide/domain/compute-daily-guide";
import type { ComputedDailyGuide } from "../../../daily-guide/domain/computed-daily-guide";
import { computeDailyGuideDifferenceKcal } from "../../../daily-guide/domain/compute-daily-guide-difference-kcal";
import { computeTargetWeightAtPace } from "../compute-target-weight-at-pace";
import { computeTargetWeightLimits } from "../compute-target-weight-limits";
import { isOnDirectionSide } from "../is-on-direction-side";
import { type ProposalPace, proposalPaces } from "../proposal-pace";
import { weeklyPaceRates } from "../weekly-pace-rates";
import type { WeightChangeGoalInputs } from "../weight-change-goal-inputs";

export const computeGoalProposals = (
  goal: WeightChangeGoalInputs,
): {
  proposals: GoalProposal[];
  hadSlowedProposal: boolean;
} => {
  const { direction, expenditureKcal, startingWeightTrendKg, daysFromStartToDeadline } = goal;
  const { gentlestKg, fastestKg, fastestEndReason } = computeTargetWeightLimits(goal);
  const candidates = proposalPaces.map((pace) => {
    const atPaceKg = computeTargetWeightAtPace({
      direction,
      startingWeightTrendKg,
      weeklyPaceRate: weeklyPaceRates[direction][pace],
      daysFromStartToDeadline,
    });
    return {
      pace,
      targetWeightKg:
        direction === "lose" ? Math.max(atPaceKg, fastestKg) : Math.min(atPaceKg, fastestKg),
    };
  });
  const proposals = candidates.map(({ pace, targetWeightKg }, index): GoalProposal => {
    const isSameAsGentlerProposal = targetWeightKg === candidates[index - 1]?.targetWeightKg;
    if (
      !isOnDirectionSide({ direction, weightKg: targetWeightKg, comparedWeightKg: gentlestKg }) ||
      isSameAsGentlerProposal
    ) {
      return { pace, status: "unavailable", reason: "daily_guide_below_minimum" };
    }
    const dailyGuide = computeDailyGuide({
      expenditureKcal,
      goal: { direction, startingWeightTrendKg, targetWeightKg, daysFromStartToDeadline },
    });
    return {
      pace,
      status: "offered",
      targetWeightKg,
      dailyGuide,
      dailyGuideDifferenceKcal: computeDailyGuideDifferenceKcal({
        expenditureKcal,
        dailyGuideEnergyKcal: dailyGuide.energyKcal,
      }),
    };
  });
  return { proposals, hadSlowedProposal: fastestEndReason === "daily_guide_below_minimum" };
};

export type GoalProposal = { pace: ProposalPace } & (
  | {
      status: "offered";
      targetWeightKg: number;
      dailyGuide: ComputedDailyGuide;
      dailyGuideDifferenceKcal: number;
    }
  | { status: "unavailable"; reason: "daily_guide_below_minimum" }
);
