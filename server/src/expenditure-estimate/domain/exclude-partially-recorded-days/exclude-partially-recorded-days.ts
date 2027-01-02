import fullyRecordedDays from "../../../../../shared/fully-recorded-days.json";
import { computeMedian } from "../../../domain/compute-median";

export const excludePartiallyRecordedDays = <TDay extends { kcal: number }>(
  days: readonly TDay[],
): TDay[] => {
  if (days.length < fullyRecordedDays.minimumDaysToExclude) {
    return [...days];
  }
  const threshold = computeMedian(days.map(({ kcal }) => kcal)) / 2;
  return days.filter(({ kcal }) => threshold <= kcal);
};
