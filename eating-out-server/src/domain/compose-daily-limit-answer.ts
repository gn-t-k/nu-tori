import { maximumCallsPerDay } from "./maximum-calls-per-day";
import type { FailedAnswer } from "./search-answer";
import { startDayInJapan } from "./to-day-in-japan";

export const composeDailyLimitAnswer = (
  callCountToday: number,
  now: Date,
): FailedAnswer | undefined => {
  if (callCountToday < maximumCallsPerDay) return undefined;
  const elapsedSeconds = (now.getTime() - startDayInJapan(now).getTime()) / 1000;
  return {
    answer: "failed",
    reason: "daily_limit",
    retryAfterSeconds: Math.ceil(86_400 - elapsedSeconds),
  };
};
