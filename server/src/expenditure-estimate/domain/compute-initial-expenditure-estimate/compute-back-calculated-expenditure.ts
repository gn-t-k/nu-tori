import { countDaysBetween } from "../../../domain/count-days-between";
import { kilocaloriesPerKilogram } from "../../../domain/kilocalories-per-kilogram";
import { excludePartiallyRecordedDays } from "../exclude-partially-recorded-days";

export const computeBackCalculatedExpenditure = (
  energyIntakes: readonly { calendarDay: string; kcal: number }[],
  dailyWeights: readonly { calendarDay: string; weightKg: number }[],
): number | undefined => {
  const minimumIntakeDays = 14;
  const intakeDays = excludePartiallyRecordedDays(energyIntakes);
  if (intakeDays.length < minimumIntakeDays) {
    return undefined;
  }
  const slope = computeWeightSlope(dailyWeights);
  if (slope === undefined) {
    return undefined;
  }
  const averageIntake = intakeDays.reduce((sum, { kcal }) => sum + kcal, 0) / intakeDays.length;
  return averageIntake - kilocaloriesPerKilogram * slope;
};

const computeWeightSlope = (
  dailyWeights: readonly { calendarDay: string; weightKg: number }[],
): number | undefined => {
  const minimumWeightDays = 4;
  const minimumSpanDays = 14;
  const days = dailyWeights.map(({ calendarDay }) => calendarDay).toSorted();
  const firstDay = days.at(0);
  const lastDay = days.at(-1);
  if (
    firstDay === undefined ||
    lastDay === undefined ||
    days.length < minimumWeightDays ||
    countDaysBetween(firstDay, lastDay) < minimumSpanDays
  ) {
    return undefined;
  }
  const points = dailyWeights.map(({ calendarDay, weightKg }) => ({
    day: countDaysBetween(firstDay, calendarDay),
    weightKg,
  }));
  const meanDay = points.reduce((sum, { day }) => sum + day, 0) / points.length;
  const meanWeightKg = points.reduce((sum, { weightKg }) => sum + weightKg, 0) / points.length;
  const covariance = points.reduce(
    (sum, { day, weightKg }) => sum + (day - meanDay) * (weightKg - meanWeightKg),
    0,
  );
  const variance = points.reduce((sum, { day }) => sum + (day - meanDay) ** 2, 0);
  return covariance / variance;
};
