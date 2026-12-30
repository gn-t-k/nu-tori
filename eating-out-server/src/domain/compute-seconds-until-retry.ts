import { isMatching, match, P } from "ts-pattern";
import type { Failure } from "./compose-answer-without-menu";
import { computeRetryAfterSeconds } from "./compute-retry-after-seconds";
import { countLeading } from "./count-leading";
import type { NonEmpty } from "./menu-row";
import { retryDays } from "./retry-days";

export const computeSecondsUntilRetry = (
  failuresNewestFirst: Readonly<NonEmpty<Failure>>,
  now: Date,
): number => {
  const [{ reason, failedAt }] = failuresNewestFirst;
  const days = match(reason)
    .with("source_error", () => retryDays.failed(countLeading(failuresNewestFirst, isSourceError)))
    .with("unverified_site", () => retryDays.unverifiedSite)
    .with("not_published", "unreadable", "value_rejected", () =>
      retryDays.unpublished(countLeading(failuresNewestFirst, isWithoutValues)),
    )
    .exhaustive();
  return computeRetryAfterSeconds({ days, failedAt }, now);
};

const isSourceError = isMatching({ reason: "source_error" });
const isWithoutValues = isMatching({
  reason: P.union("not_published", "unreadable", "value_rejected"),
});
