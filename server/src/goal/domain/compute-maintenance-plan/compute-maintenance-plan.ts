import { computeDailyGuide } from "../../../daily-guide/domain/compute-daily-guide";
import type { ComputedDailyGuide } from "../../../daily-guide/domain/computed-daily-guide";
import { roundToTenthKg } from "../round-to-tenth-kg";

export const computeMaintenancePlan = ({
  expenditureKcal,
  startingWeightTrendKg,
}: {
  expenditureKcal: number;
  startingWeightTrendKg: number;
}): { targetWeightKg: number; dailyGuide: ComputedDailyGuide } => {
  const targetWeightKg = roundToTenthKg(startingWeightTrendKg, "round");
  return {
    targetWeightKg,
    dailyGuide: computeDailyGuide({
      expenditureKcal,
      goal: { direction: "maintain", targetWeightKg },
    }),
  };
};
