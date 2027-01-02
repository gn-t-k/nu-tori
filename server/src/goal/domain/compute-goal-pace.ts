import { findWeightTrendOnOrBefore } from "../../weight-trend/domain/find-weight-trend-on-or-before";
import type { WeightTrend } from "../../weight-trend/domain/weight-trend";
import { classifyGoal } from "./classify-goal";
import { computePace, type Pace } from "./compute-pace";
import type { Goal } from "./goal";

export const computeGoalPace = ({
  goal,
  judgedOn,
  weightTrend,
  weightRecordDays,
}: {
  goal: Pick<
    Goal,
    | "startedOn"
    | "startingWeightTrendKg"
    | "targetWeightKg"
    | "weightChange"
    | "rests"
    | "achievement"
  >;
  judgedOn: string;
  weightTrend: WeightTrend;
  weightRecordDays: readonly string[];
}): Pace | undefined => {
  if (findWeightTrendOnOrBefore(weightTrend, goal.startedOn) === undefined) {
    return undefined;
  }
  const classified = classifyGoal(goal);
  return computePace({
    judgedOn,
    weightTrend,
    weightRecordDays,
    goal:
      classified.direction === "maintain"
        ? { direction: "maintain", targetWeightKg: goal.targetWeightKg }
        : {
            direction: classified.direction,
            startedOn: goal.startedOn,
            deadlineOn: classified.weightChange.deadlineOn,
            targetWeightKg: goal.targetWeightKg,
            rests: goal.rests,
          },
    achievedOn: goal.achievement?.achievedOn,
  });
};
