import { match } from "ts-pattern";
import { kilocaloriesPerKilogram } from "../../../domain/kilocalories-per-kilogram";
import type {
  ExpenditureDeviationDirection,
  InitialExpenditureSource,
} from "../../../expenditure-estimate/domain/expenditure-estimate";
import { floatingPointTolerance } from "../../../domain/floating-point-tolerance";
import { daysPerWeek } from "../../../domain/days-per-week";
import { computeObservedExpenditure } from "../compute-observed-expenditure";

export type ReviewedExpenditureInputs = {
  previousExpenditureKcal: number;
  averageEnergyIntakeKcal: number;
  recordedMealDayCount: number;
  actualWeightChangeKg: number;
  weightChangeDayCount: number;
  initialExpenditureSource: InitialExpenditureSource | undefined;
  previousWeeks: readonly (
    | { type: "deferred" }
    | { type: "reviewed"; recordedMealDayCount: number }
  )[];
};

// 推定消費カロリーを1つの状態とみるカルマンフィルタ（#1149）
export const computeReviewedExpenditure = ({
  previousExpenditureKcal,
  averageEnergyIntakeKcal,
  recordedMealDayCount,
  actualWeightChangeKg,
  weightChangeDayCount,
  initialExpenditureSource,
  previousWeeks,
}: ReviewedExpenditureInputs): {
  predictedWeightChangeKg: number;
  deviationKg: number;
  gain: number;
  hitAdjustmentLimit: boolean;
  expenditureKcal: number;
  deviationDirection: ExpenditureDeviationDirection;
} => {
  const predictedWeightChangeKg =
    ((averageEnergyIntakeKcal - previousExpenditureKcal) * weightChangeDayCount) /
    kilocaloriesPerKilogram;
  const deviationKg = predictedWeightChangeKg - actualWeightChangeKg;
  const gain = computeGain(
    computeVarianceBeforeReview(initialExpenditureSource, previousWeeks),
    recordedMealDayCount,
  );
  const observedExpenditureKcal = computeObservedExpenditure({
    averageEnergyIntakeKcal,
    actualWeightChangeKg,
    weightChangeDayCount,
  });
  const adjustmentKcal = gain * (observedExpenditureKcal - previousExpenditureKcal);
  return {
    predictedWeightChangeKg,
    deviationKg,
    gain,
    hitAdjustmentLimit: Math.abs(adjustmentKcal) > maximumAdjustmentKcal,
    expenditureKcal: Math.round(
      previousExpenditureKcal +
        Math.min(Math.max(adjustmentKcal, -maximumAdjustmentKcal), maximumAdjustmentKcal),
    ),
    deviationDirection: toDeviationDirection(deviationKg),
  };
};

const computeVarianceBeforeReview = (
  initialExpenditureSource: InitialExpenditureSource | undefined,
  previousWeeks: ReviewedExpenditureInputs["previousWeeks"],
): number =>
  previousWeeks.reduce(
    (variance, week) => {
      const predicted = variance + weeklyProcessNoiseKcal ** 2;
      return match(week)
        .with({ type: "deferred" }, () => predicted)
        .with(
          { type: "reviewed" },
          ({ recordedMealDayCount }) =>
            predicted * (1 - computeGain(predicted, recordedMealDayCount)),
        )
        .exhaustive();
    },
    initialUncertaintyKcal(initialExpenditureSource) ** 2,
  ) +
  weeklyProcessNoiseKcal ** 2;

const computeGain = (varianceBeforeReview: number, recordedMealDayCount: number): number =>
  varianceBeforeReview /
  (varianceBeforeReview + (observationNoiseKcal ** 2 * daysPerWeek) / recordedMealDayCount);

const toDeviationDirection = (deviationKg: number): ExpenditureDeviationDirection => {
  if (Math.abs(deviationKg) < floatingPointTolerance) {
    return "zero";
  }
  return deviationKg > 0 ? "positive" : "negative";
};

const initialUncertaintyKcal = (source: InitialExpenditureSource | undefined): number =>
  match(source)
    .with("back_calculated", () => 200)
    .with("formula", undefined, () => 400)
    .exhaustive();

const weeklyProcessNoiseKcal = 40;
const observationNoiseKcal = 200;

const maximumAdjustmentKcal = 250;
