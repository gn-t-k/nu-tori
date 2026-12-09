import { match } from "ts-pattern";
import { computeReplyFailureReason } from "../../reply/domain/compute-reply-failure-reason";
import type { SentTextReplyStatus } from "./sent-text-status";
import type { ReplyRequestProgress } from "./sent-text-status-store";

export const computeSentTextReplyStatus = (
  requests: readonly ReplyRequestProgress[],
): SentTextReplyStatus => {
  if (requests.some(({ progress }) => progress === "waiting" || progress === "generating")) {
    return { type: "awaiting" };
  }
  if (requests.some(({ progress }) => progress === "replied")) {
    return { type: "replied" };
  }
  const lastEnded = requests
    .flatMap((request) =>
      request.progress === "halted" || request.progress === "abandoned" ? [request] : [],
    )
    .toSorted((a, b) => b.endedAt.getTime() - a.endedAt.getTime())[0];
  if (lastEnded === undefined) {
    return { type: "none" };
  }
  return match(lastEnded)
    .returnType<SentTextReplyStatus>()
    .with({ progress: "halted" }, ({ reason }) => ({ type: "halted", reason }))
    .with({ progress: "abandoned" }, ({ lastAttemptResult }) => ({
      type: "failed",
      reason: computeReplyFailureReason(lastAttemptResult),
    }))
    .exhaustive();
};
