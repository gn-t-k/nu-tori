import { match } from "ts-pattern";
import { computeSecondsUntilRetry } from "../compute-seconds-until-retry";
import type { FailureReason } from "../failure-reason";
import type { FailedAnswer, NotFoundAnswer } from "../search-answer";

export type Failure = { reason: FailureReason; failedAt: Date };

export const composeAnswerWithoutMenu = (
  shop: string,
  failuresNewestFirst: readonly Failure[],
  now: Date,
): NotFoundAnswer | FailedAnswer => {
  const [latest = { reason: "not_published", failedAt: now }, ...older] = failuresNewestFirst;
  const retryAfterSeconds = computeSecondsUntilRetry([latest, ...older], now);
  return match(latest.reason)
    .returnType<NotFoundAnswer | FailedAnswer>()
    .with("source_error", (reason) => ({ answer: "failed", reason, retryAfterSeconds }))
    .with("value_rejected", (reason) => ({
      answer: "not_found",
      reason,
      shop,
      retryAfterSeconds: null,
    }))
    .with("unverified_site", "not_published", "unreadable", (reason) => ({
      answer: "not_found",
      reason,
      shop,
      retryAfterSeconds,
    }))
    .exhaustive();
};
