import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { addDays } from "../../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../../domain/compute-calendar-day-in-time-zone";
import { isTimeZoneName } from "../../../domain/is-time-zone-name";
import { isWithinAcceptedRange } from "../../../domain/is-within-accepted-range";
import { millisecondsPerDay } from "../../../domain/milliseconds-per-day";
import { computeInitialExpenditureEstimate } from "../../../expenditure-estimate/domain/compute-initial-expenditure-estimate";
import { readRecordedEnergyIntakes } from "../../../expenditure-estimate/domain/read-recorded-energy-intakes";
import { readDailyWeights } from "../../../weight-trend/domain/read-daily-weights";
import { computeWeightTrend } from "../../../weight-trend/domain/compute-weight-trend";
import { findWeightTrendOnOrBefore } from "../../../weight-trend/domain/find-weight-trend-on-or-before";
import type { Goal } from "../goal";
import type { GoalSetupExpenditure } from "../goal-setup-expenditure";
import { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { GoalSetupStores } from "../goal-setup-stores";
import type { GoalSetupSituation } from "../goal-setup-situation";

export type GoalSetupBasis = {
  startedOn: string;
  currentGoal: Goal | undefined;
  startingWeightTrend: StartingWeightTrend | undefined;
  expenditure: GoalSetupExpenditure | undefined;
};

export type StartingWeightTrend = {
  trendKg: number;
  lastWeightRecordedOn: string;
};

export const resolveGoalSetupBasis = (
  stores: GoalSetupStores,
  situation: GoalSetupSituation,
  now: Date,
): R.Result<GoalSetupBasis, GoalSetupRequestRejectedError> =>
  R.pipe(
    validateSituation(situation),
    R.andThen(() => {
      const today = computeCalendarDayInTimeZone(now, situation.timeZone);
      const currentGoal = stores.goal.findCurrent();
      const startedOn =
        currentGoal !== undefined && today < currentGoal.startedOn ? currentGoal.startedOn : today;
      const dailyWeights = readDailyWeights(stores.weightRecord);
      const trend = findWeightTrendOnOrBefore(computeWeightTrend(dailyWeights), startedOn);
      const lastWeightRecordedOn = dailyWeights.findLast(
        ({ calendarDay }) => calendarDay <= startedOn,
      )?.calendarDay;
      const startingWeightTrend =
        trend === undefined || lastWeightRecordedOn === undefined
          ? undefined
          : { trendKg: trend.trendKg, lastWeightRecordedOn };
      return R.pipe(
        currentGoal === undefined
          ? estimateInitialExpenditure(stores, situation, {
              today,
              dailyWeights,
              startingWeightTrendKg: startingWeightTrend?.trendKg,
            })
          : R.succeed(readCurrentExpenditure(stores)),
        R.map((expenditure) => ({ startedOn, currentGoal, startingWeightTrend, expenditure })),
      );
    }),
  );

const validateSituation = ({
  timeZone,
  bodyData,
}: GoalSetupSituation): R.Result<void, GoalSetupRequestRejectedError> => {
  if (!isTimeZoneName(timeZone)) {
    return R.fail(new GoalSetupRequestRejectedError({ reason: "invalid_time_zone" }));
  }
  if (
    bodyData !== undefined &&
    !(
      isWithinAcceptedRange("heightCentimeters", bodyData.heightCentimeters) &&
      isWithinAcceptedRange("ageYears", bodyData.ageYears)
    )
  ) {
    return R.fail(new GoalSetupRequestRejectedError({ reason: "body_data_out_of_range" }));
  }
  return R.succeed();
};

const estimateInitialExpenditure = (
  stores: GoalSetupStores,
  { preUseEnergyIntakes, bodyData }: GoalSetupSituation,
  {
    today,
    dailyWeights,
    startingWeightTrendKg,
  }: {
    today: string;
    dailyWeights: readonly { calendarDay: string; weightKg: number }[];
    startingWeightTrendKg: number | undefined;
  },
): R.Result<GoalSetupExpenditure | undefined, never> => {
  const since = new Date(Date.parse(`${addDays(today, -29)}T00:00:00Z`) - millisecondsPerDay);
  return R.pipe(
    computeInitialExpenditureEstimate({
      today,
      startedUsingOn: stores.firstSignIn.findStartedOn() ?? today,
      deviceEnergyIntakes: preUseEnergyIntakes,
      recordedEnergyIntakes: readRecordedEnergyIntakes(stores, since),
      dailyWeights,
      startingWeightTrendKg,
      bodyData,
    }),
    R.orElse((error) =>
      match(error)
        .returnType<R.Result<undefined, never>>()
        .with({ name: "FormulaInputsMissingError" }, () => R.succeed(undefined))
        .exhaustive(),
    ),
  );
};

const readCurrentExpenditure = (stores: GoalSetupStores): GoalSetupExpenditure => {
  const estimate = stores.expenditureEstimate.findCurrent();
  if (estimate === undefined) {
    throw new Error("今の目標があるのに、推定消費カロリーの推定が無い");
  }
  return {
    source: "current",
    kcal: estimate.expenditureKcal,
    expenditureEstimateId: estimate.id,
  };
};
