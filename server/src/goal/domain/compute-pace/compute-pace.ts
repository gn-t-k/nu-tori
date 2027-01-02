import { addDays } from "../../../domain/add-days";
import { countDaysBetween } from "../../../domain/count-days-between";
import { findWeightTrendOnOrBefore } from "../../../weight-trend/domain/find-weight-trend-on-or-before";
import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";
import { roundToTenthKg } from "../round-to-tenth-kg";
import type { RestedDays } from "../goal-rest";
import type { WeightChangeDirection } from "../weight-change-direction";
import { floatingPointTolerance } from "../../../domain/floating-point-tolerance";
import { maintenanceBandKg } from "../maintenance-band-kg";
import { paceWindowDays } from "../pace-window-days";
import { minimumWeightRecordDayCount } from "../minimum-weight-record-day-count";

export type PaceGoal =
  | {
      direction: WeightChangeDirection;
      startedOn: string;
      deadlineOn: string;
      targetWeightKg: number;
      rests: readonly RestedDays[];
    }
  | { direction: "maintain"; targetWeightKg: number };

export type Pace =
  | { status: "onTrack"; actualKgPerWeek: number; requiredKgPerWeek: number }
  | { status: "behind"; shortfallKg: number; actualKgPerWeek: number; requiredKgPerWeek: number }
  | { status: "inconclusive"; weightRecordDayCount: number }
  | { status: "pending" }
  | { status: "unavailable" }
  | { status: "maintenance"; isWithinBand: boolean };

// 端末にも同じ手順を置く（docs/agents/shared-rules.md の「ペース」）
export const computePace = ({
  judgedOn,
  weightTrend,
  weightRecordDays,
  goal,
  achievedOn,
}: {
  judgedOn: string;
  weightTrend: WeightTrend;
  weightRecordDays: readonly string[];
  goal: PaceGoal;
  achievedOn: string | undefined;
}): Pace => {
  if (goal.direction === "maintain") {
    const trendKg = findWeightTrendOnOrBefore(weightTrend, judgedOn)?.trendKg;
    if (trendKg === undefined) {
      throw new Error("目標の開始の日より前に体重の傾向が無い");
    }
    const isWithinBand =
      Math.abs(trendKg - goal.targetWeightKg) <= maintenanceBandKg + floatingPointTolerance;
    return { status: "maintenance", isWithinBand };
  }
  if (judgedOn >= goal.deadlineOn || (achievedOn !== undefined && judgedOn >= achievedOn)) {
    return { status: "unavailable" };
  }
  const lastRest = goal.rests.findLast(
    ({ startedOn, resumesOn }) => startedOn < resumesOn && startedOn <= judgedOn,
  );
  if (countDaysBetween(lastRest?.resumesOn ?? goal.startedOn, judgedOn) < paceWindowDays) {
    return { status: "pending" };
  }
  const windowStartOn = addDays(judgedOn, -(paceWindowDays - 1));
  const weightRecordDayCount = new Set(
    weightRecordDays.filter((day) => windowStartOn <= day && day <= judgedOn),
  ).size;
  if (weightRecordDayCount < minimumWeightRecordDayCount) {
    return { status: "inconclusive", weightRecordDayCount };
  }
  const judgedTrendKg = findWeightTrendOnOrBefore(weightTrend, judgedOn)?.trendKg;
  const earlierTrendKg = findWeightTrendOnOrBefore(
    weightTrend,
    addDays(judgedOn, -paceWindowDays),
  )?.trendKg;
  if (judgedTrendKg === undefined || earlierTrendKg === undefined) {
    throw new Error("目標の開始の日より前に体重の傾向が無い");
  }
  const actualKgPerWeek = (judgedTrendKg - earlierTrendKg) / 2;
  const weeksToDeadline = countDaysBetween(judgedOn, goal.deadlineOn) / 7;
  const projectedKg = judgedTrendKg + actualKgPerWeek * weeksToDeadline;
  const rounded = {
    actualKgPerWeek: roundRateKg(actualKgPerWeek),
    requiredKgPerWeek: roundRateKg((goal.targetWeightKg - judgedTrendKg) / weeksToDeadline),
  };
  const sign = goal.direction === "lose" ? -1 : 1;
  const shortfallKg = sign * (goal.targetWeightKg - projectedKg);
  if (shortfallKg <= floatingPointTolerance) {
    return { status: "onTrack", ...rounded };
  }
  return { status: "behind", shortfallKg: roundToTenthKg(shortfallKg, "ceil"), ...rounded };
};

// -0.04 kg/週のような値が -0 にならないよう、0 を足して -0 を 0 にする（端末の JSON では 0 と -0 を分けない）
const roundRateKg = (kgPerWeek: number): number => roundToTenthKg(kgPerWeek, "round") + 0;
