import { kilocaloriesPerKilogram } from "../../../domain/kilocalories-per-kilogram";
import { computeMacronutrientGuides } from "../compute-macronutrient-guides";
import type { ComputedReviewedDailyGuide } from "../computed-daily-guide";
import type { DailyGuideMainReason } from "../daily-guide";
import { maximumWeeklyChangeKcal } from "../maximum-weekly-change-kcal";
import { minimumDailyGuideEnergyKcal } from "../minimum-daily-guide-energy-kcal";
import { computeRequiredPace, type RequiredPaceGoal } from "../compute-required-pace";
import { roundToFiftyKcal } from "../round-to-fifty-kcal";
import { floatingPointTolerance } from "../../../domain/floating-point-tolerance";

export const computeReviewedDailyGuide = ({
  expenditureKcal,
  previous,
  goal,
}: {
  expenditureKcal: number;
  previous: { energyKcal: number; expenditureKcal: number };
  goal: RequiredPaceGoal;
}): ComputedReviewedDailyGuide => {
  const pace = computeRequiredPace(goal);
  const formulaKcal = expenditureKcal + kilocaloriesPerKilogram * pace.kgPerDay;
  const isBelowMinimum = formulaKcal < minimumDailyGuideEnergyKcal - floatingPointTolerance;
  const atLeastMinimumKcal = Math.max(formulaKcal, minimumDailyGuideEnergyKcal);
  const lowerKcal = previous.energyKcal - maximumWeeklyChangeKcal;
  const upperKcal = previous.energyKcal + maximumWeeklyChangeKcal;
  const isWeeklyChangeLimited =
    atLeastMinimumKcal < lowerKcal - floatingPointTolerance ||
    atLeastMinimumKcal > upperKcal + floatingPointTolerance;
  const unroundedKcal = Math.min(Math.max(atLeastMinimumKcal, lowerKcal), upperKcal);
  const energyKcal = roundToFiftyKcal(unroundedKcal);
  return {
    energyKcal,
    ...computeMacronutrientGuides({ energyKcal, targetWeightKg: goal.targetWeightKg }),
    limitHits: [
      ...(isWeeklyChangeLimited ? (["weekly_change"] as const) : []),
      ...(pace.isLimited ? (["required_pace"] as const) : []),
      ...(isBelowMinimum && !isWeeklyChangeLimited ? (["minimum_energy"] as const) : []),
    ],
    mainReason: computeMainReason({ unroundedKcal, expenditureKcal, previous }),
  };
};

const computeMainReason = ({
  unroundedKcal,
  expenditureKcal,
  previous,
}: {
  unroundedKcal: number;
  expenditureKcal: number;
  previous: { energyKcal: number; expenditureKcal: number };
}): DailyGuideMainReason => {
  const expenditureChangeKcal = expenditureKcal - previous.expenditureKcal;
  const balanceChangeKcal =
    unroundedKcal - expenditureKcal - (previous.energyKcal - previous.expenditureKcal);
  return Math.abs(balanceChangeKcal) > Math.abs(expenditureChangeKcal) + floatingPointTolerance
    ? "balance_change"
    : "expenditure_change";
};
