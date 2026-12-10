import { weeklyPaceRates } from "../../goal/domain/weekly-pace-rates";
import type { WeightChangeDirection } from "../../goal/domain/weight-change-direction";
import { floatingPointTolerance } from "../../domain/floating-point-tolerance";
import { maintenanceBandKg } from "../../goal/domain/maintenance-band-kg";

export type RequiredPaceGoal =
  | { direction: "maintain"; targetWeightKg: number; weightTrendKg: number }
  | {
      direction: WeightChangeDirection;
      goalStartingWeightTrendKg: number;
      targetWeightKg: number;
      weightTrendKg: number;
      daysToDeadline: number;
    };

export const computeRequiredPace = (
  goal: RequiredPaceGoal,
): { kgPerDay: number; isLimited: boolean } => {
  if (goal.direction === "maintain") {
    const differenceKg = goal.targetWeightKg - goal.weightTrendKg;
    if (Math.abs(differenceKg) <= maintenanceBandKg + floatingPointTolerance) {
      return { kgPerDay: 0, isLimited: false };
    }
    return {
      kgPerDay: (Math.sign(differenceKg) * maintenanceWeeklyRate * goal.weightTrendKg) / 7,
      isLimited: false,
    };
  }
  const days = Math.max(goal.daysToDeadline, 7);
  const sign = goal.direction === "lose" ? -1 : 1;
  const towardGoalKgPerDay = Math.max(
    (sign * (goal.targetWeightKg - goal.weightTrendKg)) / days,
    0,
  );
  const maximumKgPerDay =
    (weeklyPaceRates[goal.direction].hard * goal.goalStartingWeightTrendKg) / 7;
  const isLimited = towardGoalKgPerDay > maximumKgPerDay * (1 + floatingPointTolerance);
  return { kgPerDay: sign * Math.min(towardGoalKgPerDay, maximumKgPerDay), isLimited };
};

const maintenanceWeeklyRate = 0.0015;
