import type { WeightChangeDirection } from "./weight-change-direction";

export type WeightChangeGoalInputs = {
  direction: WeightChangeDirection;
  expenditureKcal: number;
  startingWeightTrendKg: number;
  daysFromStartToDeadline: number;
};
