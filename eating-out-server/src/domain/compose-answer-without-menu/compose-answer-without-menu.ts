import { isMatching, match, P } from "ts-pattern";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import { countLeading } from "../count-leading";
import type { FailureReason } from "../failure-reason";
import { retryDays } from "../retry-days";
import type { FailedAnswer, NotFoundAnswer } from "../search-answer";

export type Failure = { reason: FailureReason; failedAt: Date };

export const composeAnswerWithoutMenu = (
  shop: string,
  failuresNewestFirst: readonly Failure[],
  now: Date,
): NotFoundAnswer | FailedAnswer => {
  const [latest = { reason: "not_published", failedAt: now }, ...older] = failuresNewestFirst;
  const countConsecutive = (isCounted: (failure: Failure) => boolean): number =>
    countLeading([latest, ...older], isCounted);
  const retryAfter = (days: number): number =>
    computeRetryAfterSeconds({ days, failedAt: latest.failedAt }, now);
  return match(latest.reason)
    .returnType<NotFoundAnswer | FailedAnswer>()
    .with("source_error", (reason) => ({
      answer: "failed",
      reason,
      retryAfterSeconds: retryAfter(retryDays.failed(countConsecutive(isSourceError))),
    }))
    .with("value_rejected", (reason) => ({
      answer: "not_found",
      reason,
      shop,
      retryAfterSeconds: null,
    }))
    .with("unverified_site", (reason) => ({
      answer: "not_found",
      reason,
      shop,
      retryAfterSeconds: retryAfter(retryDays.unverifiedSite),
    }))
    .with("not_published", "unreadable", (reason) => ({
      answer: "not_found",
      reason,
      shop,
      retryAfterSeconds: retryAfter(retryDays.unpublished(countConsecutive(isUnpublished))),
    }))
    .exhaustive();
};

const isSourceError = isMatching({ reason: "source_error" });
const isUnpublished = isMatching({ reason: P.union("not_published", "unreadable") });
