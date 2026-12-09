import type { ReplyFailureReason } from "../../sent-text-status/domain/sent-text-status";
import type { ReplyAttemptConclusion } from "./reply-attempt";

export const computeReplyFailureReason = (
  lastAttemptResult: ReplyAttemptConclusion["result"] | undefined,
): ReplyFailureReason =>
  lastAttemptResult === "bad_request" ? "bad_request" : "retries_exhausted";
