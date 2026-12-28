import type { FailureReason } from "./failure-reason";
import { freshDays } from "./fresh-days";

export type RetryReason =
  | Exclude<FailureReason, "value_rejected">
  | "unknown_shop"
  | "content_changed"
  | "robots_disallowed";

export const computeRetryAfterSeconds = (
  failure: { reason: RetryReason; consecutiveCount: number; failedAt: Date },
  now: Date,
): number => {
  const intervalSeconds = intervalDaysByReason[failure.reason](failure.consecutiveCount) * 86_400;
  const elapsedSeconds = (now.getTime() - failure.failedAt.getTime()) / 1000;
  return Math.max(0, Math.ceil(intervalSeconds - elapsedSeconds));
};

const thirtyDays = () => 30;
const unpublishedDays = (count: number) => [1, 30, 60, 120][count - 1] ?? 180;
const sourceErrorDays = (count: number) => Math.min(2 ** (count - 1), 30);

const intervalDaysByReason: Record<RetryReason, (consecutiveCount: number) => number> = {
  unknown_shop: thirtyDays,
  unverified_site: thirtyDays,
  not_published: unpublishedDays,
  unreadable: unpublishedDays,
  source_error: sourceErrorDays,
  content_changed: () => freshDays,
  robots_disallowed: thirtyDays,
};
