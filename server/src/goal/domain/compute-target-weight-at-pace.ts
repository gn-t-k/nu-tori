import { roundToTenthKg } from "./round-to-tenth-kg";
import type { WeightChangeDirection } from "./weight-change-direction";

export const computeTargetWeightAtPace = ({
  direction,
  startingWeightTrendKg,
  weeklyPaceRate,
  daysFromStartToDeadline,
}: {
  direction: WeightChangeDirection;
  startingWeightTrendKg: number;
  weeklyPaceRate: number;
  daysFromStartToDeadline: number;
}): number => {
  const changeRate = (weeklyPaceRate * daysFromStartToDeadline) / 7;
  return direction === "lose"
    ? roundToTenthKg(startingWeightTrendKg * (1 - changeRate), "ceil")
    : roundToTenthKg(startingWeightTrendKg * (1 + changeRate), "floor");
};
