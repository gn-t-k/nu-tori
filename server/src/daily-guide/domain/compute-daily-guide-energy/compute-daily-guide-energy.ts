import { kilocaloriesPerKilogram } from "../../../domain/kilocalories-per-kilogram";
import type { ComputedDailyGuide } from "../computed-daily-guide";
import type { DailyGuideGoal } from "../daily-guide-goal";
import { minimumDailyGuideEnergyKcal } from "../minimum-daily-guide-energy-kcal";
import { computeRequiredPace, type RequiredPaceGoal } from "../compute-required-pace";
import { roundToFiftyKcal } from "../round-to-fifty-kcal";
import { floatingPointTolerance } from "../../../domain/floating-point-tolerance";

export const computeDailyGuideEnergy = ({
  expenditureKcal,
  goal,
}: {
  expenditureKcal: number;
  goal: DailyGuideGoal;
}): Pick<ComputedDailyGuide, "energyKcal" | "limitHits"> => {
  const pace = computeRequiredPace(toRequiredPaceGoalAtStart(goal));
  const energyKcal = expenditureKcal + kilocaloriesPerKilogram * pace.kgPerDay;
  const isBelowMinimum = energyKcal < minimumDailyGuideEnergyKcal - floatingPointTolerance;
  return {
    energyKcal: roundToFiftyKcal(Math.max(energyKcal, minimumDailyGuideEnergyKcal)),
    limitHits: [
      ...(pace.isLimited ? (["required_pace"] as const) : []),
      ...(isBelowMinimum ? (["minimum_energy"] as const) : []),
    ],
  };
};

const toRequiredPaceGoalAtStart = (goal: DailyGuideGoal): RequiredPaceGoal =>
  goal.direction === "maintain"
    ? { ...goal, weightTrendKg: goal.targetWeightKg }
    : {
        direction: goal.direction,
        goalStartingWeightTrendKg: goal.startingWeightTrendKg,
        targetWeightKg: goal.targetWeightKg,
        weightTrendKg: goal.startingWeightTrendKg,
        daysToDeadline: goal.daysFromStartToDeadline,
      };
