import { addDays } from "../../../domain/add-days";
import { countDaysBetween } from "../../../domain/count-days-between";
import type { InitialExpenditureSource } from "../../../expenditure-estimate/domain/expenditure-estimate";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import type { RestedDays } from "../../../goal/domain/goal-rest";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { computeWeightTrend } from "../../../weight-trend/domain/compute-weight-trend";
import type { WeeklyReviewDeferralReason } from "../weekly-review";
import { daysPerWeek } from "../../../domain/days-per-week";
import { computeObservedExpenditure } from "../compute-observed-expenditure";
import { computeReviewWeekRange } from "../compute-review-week-range";
import { findRecordedMealDays } from "../find-recorded-meal-days";

export type ReviewWeekInputs = {
  reviewedMonday: string;
  startedUsingOn: string | undefined;
  initialExpenditureSource: InitialExpenditureSource | undefined;
  initialExpenditureKcal: number | undefined;
  dailyWeights: readonly { calendarDay: string; weightKg: number }[];
  recordedEnergyIntakes: readonly RecordedEnergyIntake[];
  missingMealAnswers: MissingMealAnswerOfSlots;
  rests: readonly RestedDays[];
};

export type ReviewWeekJudgement =
  | { type: "deferred"; reason: WeeklyReviewDeferralReason }
  | {
      type: "reviewable";
      averageEnergyIntakeKcal: number;
      recordedMealDayCount: number;
      actualWeightChangeKg: number;
      weightChangeDayCount: number;
      sundayWeightTrendKg: number;
    };

export const judgeReviewWeek = ({
  reviewedMonday,
  startedUsingOn,
  initialExpenditureSource,
  initialExpenditureKcal,
  dailyWeights,
  recordedEnergyIntakes,
  missingMealAnswers,
  rests,
}: ReviewWeekInputs): ReviewWeekJudgement => {
  const { weekStart, weekEnd, isInWeek } = computeReviewWeekRange(reviewedMonday);

  const firstDisturbedDay = addDays(reviewedMonday, -daysDisturbedByRest);
  if (
    rests.some(
      ({ startedOn, resumesOn }) =>
        startedOn < resumesOn && startedOn < reviewedMonday && firstDisturbedDay < resumesOn,
    )
  ) {
    return { type: "deferred", reason: "goal_rest" };
  }

  if (
    initialExpenditureSource !== "back_calculated" &&
    startedUsingOn !== undefined &&
    countDaysBetween(startedUsingOn, reviewedMonday) < daysPerWeek
  ) {
    return { type: "deferred", reason: "within_first_week" };
  }

  const weightChange = dailyWeights.some(({ calendarDay }) => isInWeek(calendarDay))
    ? computeWeightChange(dailyWeights, { weekStart, weekEnd })
    : undefined;
  if (weightChange === undefined) {
    return { type: "deferred", reason: "no_weight" };
  }

  const { recordedDays, fullyRecordedDays } = findRecordedMealDays(
    reviewedMonday,
    recordedEnergyIntakes,
    missingMealAnswers,
  );
  if (recordedDays.length < minimumMealDays || fullyRecordedDays.length === 0) {
    return { type: "deferred", reason: "few_meal_records" };
  }

  const averageEnergyIntakeKcal =
    fullyRecordedDays.reduce((sum, { kcal }) => sum + kcal, 0) / fullyRecordedDays.length;
  const observedExpenditureKcal = computeObservedExpenditure({
    averageEnergyIntakeKcal,
    actualWeightChangeKg: weightChange.actualWeightChangeKg,
    weightChangeDayCount: weightChange.weightChangeDayCount,
  });
  if (
    initialExpenditureKcal !== undefined &&
    observedExpenditureKcal < minimumObservedExpenditureRatio * initialExpenditureKcal
  ) {
    return { type: "deferred", reason: "few_meal_records" };
  }

  return {
    type: "reviewable",
    averageEnergyIntakeKcal,
    recordedMealDayCount: fullyRecordedDays.length,
    ...weightChange,
  };
};

const computeWeightChange = (
  dailyWeights: ReviewWeekInputs["dailyWeights"],
  { weekStart, weekEnd }: { weekStart: string; weekEnd: string },
):
  | { actualWeightChangeKg: number; weightChangeDayCount: number; sundayWeightTrendKg: number }
  | undefined => {
  const trend = computeWeightTrend(dailyWeights);
  const trendOn = (calendarDay: string) => trend.find((point) => point.calendarDay === calendarDay);
  const lastWeighedOn = (lastDay: string) =>
    dailyWeights.findLast(({ calendarDay }) => calendarDay <= lastDay)?.calendarDay;
  const previousSunday = addDays(weekStart, -1);
  const previousWeekLastWeighedOn = lastWeighedOn(previousSunday);
  const start =
    previousWeekLastWeighedOn !== undefined &&
    addDays(weekStart, -daysPerWeek) <= previousWeekLastWeighedOn
      ? trendOn(previousWeekLastWeighedOn)
      : (trendOn(previousSunday) ?? trendOn(weekStart));
  const weekLastWeighedOn = lastWeighedOn(weekEnd);
  const end = weekLastWeighedOn === undefined ? undefined : trendOn(weekLastWeighedOn);
  const sundayTrend = trend.findLast(({ calendarDay }) => calendarDay <= weekEnd);
  if (start === undefined || end === undefined || sundayTrend === undefined) {
    return undefined;
  }
  const weightChangeDayCount = countDaysBetween(start.calendarDay, end.calendarDay);
  return weightChangeDayCount === 0
    ? undefined
    : {
        actualWeightChangeKg: end.trendKg - start.trendKg,
        weightChangeDayCount,
        sundayWeightTrendKg: sundayTrend.trendKg,
      };
};

// 休みの週と、体重が水分で動く、休みが終わって1週間の記録では見直さない
const daysDisturbedByRest = 2 * daysPerWeek;
const minimumMealDays = 4;
const minimumObservedExpenditureRatio = 0.6;
