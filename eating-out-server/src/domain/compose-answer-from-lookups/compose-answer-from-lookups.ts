import { match } from "ts-pattern";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import type { LookupMissReason } from "../lookup-miss-reason";
import type { SearchAnswer } from "../search-answer";

export type LookupOutcome =
  | { result: "identified"; shops: string[] }
  | { result: "missed"; reason: LookupMissReason | "interrupted"; missedAt: Date };

export const composeAnswerFromLookups = (
  outcomesNewestFirst: readonly LookupOutcome[],
  now: Date,
): SearchAnswer | undefined => {
  const settled = outcomesNewestFirst.filter(
    (outcome, index) => !isInterrupted(outcome) || isInterrupted(outcomesNewestFirst[index + 1]),
  );
  return match(settled[0])
    .returnType<SearchAnswer | undefined>()
    .with(undefined, () => undefined)
    .with({ result: "identified" }, ({ shops }) => ({ answer: "choose_shop", shops }))
    .with({ result: "missed", reason: "unknown_shop" }, ({ reason, missedAt }) => {
      const retryAfterSeconds = computeRetryAfterSeconds(
        { reason, consecutiveCount: 1, failedAt: missedAt },
        now,
      );
      return retryAfterSeconds === 0
        ? undefined
        : { answer: "not_found", reason, retryAfterSeconds };
    })
    .with({ result: "missed" }, ({ missedAt }) => {
      const reason = "source_error";
      const retryAfterSeconds = computeRetryAfterSeconds(
        { reason, consecutiveCount: countConsecutiveFailures(settled), failedAt: missedAt },
        now,
      );
      return retryAfterSeconds === 0 ? undefined : { answer: "failed", reason, retryAfterSeconds };
    })
    .exhaustive();
};

const isInterrupted = (outcome: LookupOutcome | undefined): boolean =>
  outcome?.result === "missed" && outcome.reason === "interrupted";

const countConsecutiveFailures = (outcomesNewestFirst: readonly LookupOutcome[]): number => {
  const firstOther = outcomesNewestFirst.findIndex(
    (outcome) => outcome.result === "identified" || outcome.reason === "unknown_shop",
  );
  return firstOther === -1 ? outcomesNewestFirst.length : firstOther;
};
