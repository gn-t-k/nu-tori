import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import { addDays } from "../../../domain/add-days";
import type { BodyData } from "../body-data";
import type { InitialExpenditureSource } from "../expenditure-estimate";
import { computeActivityFactor } from "./compute-activity-factor";
import { computeBackCalculatedExpenditure } from "./compute-back-calculated-expenditure";

export type InitialExpenditureEstimate = { kcal: number; source: InitialExpenditureSource };

export const computeInitialExpenditureEstimate = ({
  today,
  startedUsingOn,
  deviceEnergyIntakes,
  recordedEnergyIntakes,
  dailyWeights,
  startingWeightTrendKg,
  bodyData,
}: {
  today: string;
  startedUsingOn: string;
  deviceEnergyIntakes: readonly { calendarDay: string; kcal: number }[];
  recordedEnergyIntakes: readonly { calendarDay: string; kcal: number }[];
  dailyWeights: readonly { calendarDay: string; weightKg: number }[];
  startingWeightTrendKg: number | undefined;
  bodyData: BodyData | undefined;
}): R.Result<InitialExpenditureEstimate, FormulaInputsMissingError> => {
  const windowDays = 28;
  const firstDay = addDays(today, -windowDays);
  const isInWindow = ({ calendarDay }: { calendarDay: string }): boolean =>
    firstDay <= calendarDay && calendarDay < today;

  const backCalculated = computeBackCalculatedExpenditure(
    [
      ...deviceEnergyIntakes.filter(({ calendarDay }) => calendarDay < startedUsingOn),
      ...recordedEnergyIntakes.filter(({ calendarDay }) => startedUsingOn <= calendarDay),
    ].filter(isInWindow),
    dailyWeights.filter(isInWindow),
  );
  if (backCalculated !== undefined) {
    return R.succeed({ kcal: Math.round(backCalculated), source: "back_calculated" });
  }

  if (bodyData === undefined || startingWeightTrendKg === undefined) {
    return R.fail(new FormulaInputsMissingError());
  }
  const activityFactor = computeActivityFactor(
    match(bodyData.activity)
      .with({ type: "steps" }, ({ type, dailySteps }) => ({
        type,
        dailySteps: dailySteps.filter(isInWindow),
      }))
      .with({ type: "level" }, (level) => level)
      .exhaustive(),
  );
  if (activityFactor === undefined) {
    return R.fail(new FormulaInputsMissingError());
  }
  return R.succeed({
    kcal: Math.round(computeRestingExpenditure(bodyData, startingWeightTrendKg) * activityFactor),
    source: "formula",
  });
};

export class FormulaInputsMissingError extends ErrorFactory({
  name: "FormulaInputsMissingError",
  message: "逆算できず、推定消費カロリーの式に使う値が足りない",
}) {}

// Mifflin-St Jeor の式
const computeRestingExpenditure = (
  { sex, heightCentimeters, ageYears }: BodyData,
  weightKg: number,
): number =>
  10 * weightKg +
  6.25 * heightCentimeters -
  5 * ageYears +
  match(sex)
    .with("male", () => 5)
    .with("female", () => -161)
    .exhaustive();
