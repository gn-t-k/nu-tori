import type { WeightChangeDirection } from "../../goal/domain/weight-change-direction";

export type DailyGuideGoal =
  | { direction: "maintain"; targetWeightKg: number }
  | {
      direction: WeightChangeDirection;
      startingWeightTrendKg: number;
      targetWeightKg: number;
      daysFromStartToDeadline: number;
    };
