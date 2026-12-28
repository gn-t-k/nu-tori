import { match } from "ts-pattern";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import type { FailureReason } from "../failure-reason";
import type { FailedAnswer, NotFoundAnswer } from "../search-answer";

export type Failure = { reason: FailureReason; failedAt: Date };

// failures は新しい順。表も失敗の記録も無い店は、まだ公表を見つけていない店として答える
export const composeAnswerWithoutMenu = (
  shop: string,
  failures: readonly Failure[],
  now: Date,
): NotFoundAnswer | FailedAnswer => {
  const latest = failures[0] ?? { reason: "not_published", failedAt: now };
  const retryAfterSeconds = (reason: Exclude<FailureReason, "value_rejected">) =>
    computeRetryAfterSeconds(
      { reason, consecutiveCount: countConsecutive(failures, reason), failedAt: latest.failedAt },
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

const countConsecutive = (failures: readonly Failure[], reason: FailureReason): number => {
  const firstOther = failures.findIndex((failure) => !sharesInterval(failure.reason, reason));
  return Math.max(1, firstOther === -1 ? failures.length : firstOther);
};

const sharesInterval = (a: FailureReason, b: FailureReason): boolean =>
  a === b || (isUnpublished(a) && isUnpublished(b));

const isUnpublished = (reason: FailureReason): boolean =>
  reason === "not_published" || reason === "unreadable";
