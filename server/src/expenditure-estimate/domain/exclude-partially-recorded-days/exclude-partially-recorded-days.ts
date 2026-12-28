import { computeMedian } from "../../../domain/compute-median";

export const excludePartiallyRecordedDays = <TDay extends { kcal: number }>(
  days: readonly TDay[],
): TDay[] => {
  const minimumDaysToExclude = 7;
  if (days.length < minimumDaysToExclude) {
    return [...days];
  }
  const threshold = computeMedian(days.map(({ kcal }) => kcal)) / 2;
  return days.filter(({ kcal }) => threshold <= kcal);
};
