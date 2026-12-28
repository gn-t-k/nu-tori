import { match } from "ts-pattern";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import { countLeading } from "../count-leading";
import type { FailureReason } from "../failure-reason";
import type { FailedAnswer, NotFoundAnswer } from "../search-answer";

export type Failure = { reason: FailureReason; failedAt: Date };

export const composeAnswerWithoutMenu = (
  shop: string,
  failuresNewestFirst: readonly Failure[],
  now: Date,
): NotFoundAnswer | FailedAnswer => {
  const latest = failuresNewestFirst[0] ?? { reason: "not_published", failedAt: now };
  const retryAfterSeconds = (reason: Exclude<FailureReason, "value_rejected">) =>
    computeRetryAfterSeconds(
      {
        reason,
        consecutiveCount: Math.max(
          1,
          countLeading(failuresNewestFirst, (failure) => sharesInterval(failure.reason, reason)),
        ),
        failedAt: latest.failedAt,
      },
      now,
    );
  return match(latest.reason)
    .with("source_error", (reason) => ({
      answer: "failed" as const,
      reason,
      retryAfterSeconds: retryAfterSeconds(reason),
    }))
    .with("value_rejected", (reason) => ({
      answer: "not_found" as const,
      reason,
      shop,
      retryAfterSeconds: null,
    }))
    .with("unverified_site", "not_published", "unreadable", (reason) => ({
      answer: "not_found" as const,
      reason,
      shop,
      retryAfterSeconds: retryAfterSeconds(reason),
    }))
    .exhaustive();
};

const sharesInterval = (a: FailureReason, b: FailureReason): boolean =>
  a === b || (isUnpublished(a) && isUnpublished(b));

const isUnpublished = (reason: FailureReason): boolean =>
  reason === "not_published" || reason === "unreadable";
