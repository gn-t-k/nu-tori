import { isMatching, match, P } from "ts-pattern";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import { countLeading } from "../count-leading";
import { dropRetriableInterruptions } from "../drop-retriable-interruptions";
import type { LookupMissReason } from "../lookup-miss-reason";
import { retryDays } from "../retry-days";
import type { AnswerWithoutItems } from "../search-answer";

export type LookupOutcome =
  | { result: "identified"; shops: string[] }
  | { result: "missed"; reason: LookupMissReason | "interrupted"; missedAt: Date };

export const composeAnswerFromLookups = (
  outcomesNewestFirst: readonly LookupOutcome[],
  now: Date,
): AnswerWithoutItems | undefined => {
  const settled = dropRetriableInterruptions(outcomesNewestFirst, isInterrupted);
  return match(settled[0])
    .returnType<AnswerWithoutItems | undefined>()
    .with(undefined, () => undefined)
    .with({ result: "identified" }, ({ shops }) => ({ answer: "choose_shop", shops }))
    .with({ result: "missed", reason: "unknown_shop" }, ({ reason, missedAt }) => {
      const retryAfterSeconds = computeRetryAfterSeconds(
        { days: retryDays.unknownShop, failedAt: missedAt },
        now,
      );
      return retryAfterSeconds === 0
        ? undefined
        : { answer: "not_found", reason, retryAfterSeconds };
    })
    .with({ result: "missed" }, ({ missedAt }) => {
      const retryAfterSeconds = computeRetryAfterSeconds(
        { days: retryDays.failed(countLeading(settled, isFailure)), failedAt: missedAt },
        now,
      );
      return retryAfterSeconds === 0
        ? undefined
        : { answer: "failed", reason: "source_error", retryAfterSeconds };
    })
    .exhaustive();
};

const isInterrupted = isMatching({ result: "missed", reason: "interrupted" });
const isFailure = isMatching({
  result: "missed",
  reason: P.union("source_error", "interrupted"),
});
