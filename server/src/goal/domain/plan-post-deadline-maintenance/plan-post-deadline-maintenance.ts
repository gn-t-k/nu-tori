import { addDays } from "../../../domain/add-days";
import { findWeightTrendOnOrBefore } from "../../../weight-trend/domain/find-weight-trend-on-or-before";
import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";
import type { Goal } from "../goal";
import { roundToTenthKg } from "../round-to-tenth-kg";

export type PostDeadlineMaintenanceGoal = Pick<
  Goal,
  "startingWeightTrendKg" | "targetWeightKg" | "weightChange"
>;

export const planPostDeadlineMaintenance = ({
  goal,
  reviewedMonday,
  weightTrend,
}: {
  goal: PostDeadlineMaintenanceGoal;
  reviewedMonday: string;
  weightTrend: WeightTrend;
}): { targetWeightKg: number; startingWeightTrendKg: number } | undefined => {
  if (goal.weightChange === undefined || reviewedMonday <= goal.weightChange.deadlineOn) {
    return undefined;
  }
  const sundayTrend = findWeightTrendOnOrBefore(weightTrend, addDays(reviewedMonday, -1));
  if (sundayTrend === undefined) {
    throw new Error("期限後の維持に移る月曜の前の日曜に、体重の傾向が無い");
  }
  return {
    targetWeightKg: roundToTenthKg(sundayTrend.trendKg, "round"),
    startingWeightTrendKg: sundayTrend.trendKg,
  };
};
