import type { EstimationSchedule } from "../../estimation/domain/estimation-schedule";
import { sortSchedulesNewestFirst } from "../../estimation/domain/sort-schedules-newest-first";

const maximumRecentRetries = 3;
const recentRetryWindowMs = 10 * 60 * 1000;

export const findMealRetryableAt = (schedules: readonly EstimationSchedule[]): Date | undefined => {
  const oldestRecentRetry = sortSchedulesNewestFirst(schedules).filter(
    (_, index, sorted) => sorted[index + 1]?.progress === "abandoned",
  )[maximumRecentRetries - 1];
  return oldestRecentRetry === undefined
    ? undefined
    : new Date(oldestRecentRetry.dueAt.getTime() + recentRetryWindowMs);
};
