import type { FailedAnswer } from "../search-answer";
import { startDayInJapan, startMonthInJapan } from "../to-day-in-japan";

type Spending = { spent: number; limit: number };

export const composeDailyLimitAnswer = (
  { spent, limit }: Spending,
  now: Date,
): FailedAnswer | undefined => {
  if (spent < limit) return undefined;
  const tomorrow = startDayInJapan(new Date(startDayInJapan(now).getTime() + dayMs));
  return {
    answer: "failed",
    reason: "daily_limit",
    retryAfterSeconds: countSeconds(now, tomorrow),
  };
};

export const composeMonthlyLimitAnswer = (
  { spent, limit }: Spending,
  now: Date,
): FailedAnswer | undefined => {
  if (spent < limit) return undefined;
  const nextMonth = startMonthInJapan(new Date(startMonthInJapan(now).getTime() + 31 * dayMs));
  return {
    answer: "failed",
    reason: "monthly_limit",
    retryAfterSeconds: countSeconds(now, nextMonth),
  };
};

const dayMs = 86_400_000;

const countSeconds = (from: Date, to: Date): number =>
  Math.ceil((to.getTime() - from.getTime()) / 1000);
