import { isMatching, match, P } from "ts-pattern";
import type { CheckFailureReason } from "../check-failure-reason";
import { computeRetryAfterSeconds } from "../compute-retry-after-seconds";
import { countLeading } from "../count-leading";
import { dropRetriableInterruptions } from "../drop-retriable-interruptions";
import { freshDays } from "../fresh-days";
import { retryDays } from "../retry-days";

export type UnconfirmedCheck = {
  reason: CheckFailureReason | "interrupted";
  failedAt: Date;
};

export type UnconfirmedCheckSummary = {
  latestReason: UnconfirmedCheck["reason"] | undefined;
  isRefusedByRobots: boolean;
  hasChangedContent: boolean;
  retryAfterSeconds: number;
};

export const summarizeUnconfirmedChecks = (
  newestFirst: readonly UnconfirmedCheck[],
  now: Date,
): UnconfirmedCheckSummary => {
  const settled = dropRetriableInterruptions(newestFirst, isInterrupted);
  const latest = settled[0];
  return {
    latestReason: latest?.reason,
    isRefusedByRobots: settled.find((check) => !isUnreached(check))?.reason === "robots_disallowed",
    hasChangedContent: newestFirst.some(({ reason }) => reason === "content_changed"),
    retryAfterSeconds: match(latest)
      .with(undefined, { reason: "value_rejected" }, () => 0)
      .with({ reason: "content_changed" }, ({ failedAt }) =>
        computeRetryAfterSeconds({ days: freshDays, failedAt }, now),
      )
      .with({ reason: "robots_disallowed" }, ({ failedAt }) =>
        computeRetryAfterSeconds({ days: retryDays.refusedByRobots, failedAt }, now),
      )
      .with(unavailable, ({ failedAt }) =>
        computeRetryAfterSeconds(
          { days: retryDays.failed(countLeading(settled, isMatching(unavailable))), failedAt },
          now,
        ),
      )
      .exhaustive(),
  };
};

const unreachedReasons = [
  "interrupted",
  "robots_unreachable",
  "unofficial_redirect",
  "source_error",
] as const;
const unavailable = { reason: P.union(...unreachedReasons, "unreadable") };

const isInterrupted = isMatching({ reason: "interrupted" });
const isUnreached = isMatching({ reason: P.union(...unreachedReasons) });
