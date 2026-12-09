import type { WeightChangeDirection } from "./weight-change-direction";

export const isOnDirectionSide = ({
  direction,
  weightKg,
  comparedWeightKg,
}: {
  direction: WeightChangeDirection;
  weightKg: number;
  comparedWeightKg: number;
}): boolean => (direction === "lose" ? weightKg <= comparedWeightKg : weightKg >= comparedWeightKg);
