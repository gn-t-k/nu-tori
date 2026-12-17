import { findWeightTrendOnOrBefore } from "../../../weight-trend/domain/find-weight-trend-on-or-before";
import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";
import type { Goal } from "../goal";

export type DeadlineConfirmationGoal = Pick<
  Goal,
  "weightChange" | "deadlineConfirmation" | "closure"
>;

export const judgeDeadlineConfirmation = ({
  goal,
  today,
  weightTrend,
}: {
  goal: DeadlineConfirmationGoal;
  today: string;
  weightTrend: WeightTrend;
}): { deadlineWeightTrendKg: number } | undefined => {
  if (goal.weightChange === undefined || goal.deadlineConfirmation !== undefined) {
    return undefined;
  }
  const { deadlineOn } = goal.weightChange;
  if (today <= deadlineOn || (goal.closure !== undefined && goal.closure.endedOn < deadlineOn)) {
    return undefined;
  }
  const deadlineTrend = findWeightTrendOnOrBefore(weightTrend, deadlineOn);
  return deadlineTrend === undefined ? undefined : { deadlineWeightTrendKg: deadlineTrend.trendKg };
};
