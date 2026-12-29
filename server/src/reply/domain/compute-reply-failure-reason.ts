import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { ReplyFailureReason } from "../../sent-text-status/domain/sent-text-status";

export const computeReplyFailureReason = (
  lastAttemptResult: LlmAttemptConclusion["result"] | undefined,
): ReplyFailureReason =>
  lastAttemptResult === "bad_request" ? "bad_request" : "retries_exhausted";
