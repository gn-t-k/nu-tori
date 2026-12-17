import { minimumDailyGuideEnergyKcal } from "../../daily-guide/domain/minimum-daily-guide-energy-kcal";
import { computeTargetWeightAtPace } from "./compute-target-weight-at-pace";
import { kilocaloriesPerKilogram } from "../../domain/kilocalories-per-kilogram";
import { roundToTenthKg } from "./round-to-tenth-kg";
import { weeklyPaceRates } from "./weekly-pace-rates";
import type { FastestEndReason } from "./fastest-end-reason";
import type { WeightChangeGoalInputs } from "./weight-change-goal-inputs";
import { isOnDirectionSide } from "./is-on-direction-side";
import type { WeightChangeDirection } from "./weight-change-direction";

export const computeTargetWeightLimits = ({
  direction,
  expenditureKcal,
  startingWeightTrendKg,
  daysFromStartToDeadline,
}: WeightChangeGoalInputs): {
  gentlestKg: number;
  fastestKg: number;
  fastestEndReason: FastestEndReason;
} => {
  const startingTenths = Math.round(startingWeightTrendKg * 10);
  const hardPaceKg = computeTargetWeightAtPace({
    direction,
    startingWeightTrendKg,
    weeklyPaceRate: weeklyPaceRates[direction].hard,
    daysFromStartToDeadline,
  });
  if (direction === "gain") {
    return {
      gentlestKg: (startingTenths + 1) / 10,
      fastestKg: hardPaceKg,
      fastestEndReason: "pace_too_fast",
    };
  }
  const minimumEnergyKg = roundToTenthKg(
    startingWeightTrendKg -
      ((expenditureKcal - minimumDailyGuideEnergyKcal) / kilocaloriesPerKilogram) *
        daysFromStartToDeadline,
    "ceil",
  );
  return {
    gentlestKg: (startingTenths - 1) / 10,
    fastestKg: Math.max(hardPaceKg, minimumEnergyKg),
    fastestEndReason: minimumEnergyKg > hardPaceKg ? "daily_guide_below_minimum" : "pace_too_fast",
  };
};

export const hasAcceptedTargetWeight = (
  direction: WeightChangeDirection,
  { gentlestKg, fastestKg }: { gentlestKg: number; fastestKg: number },
): boolean => isOnDirectionSide({ direction, weightKg: fastestKg, comparedWeightKg: gentlestKg });
