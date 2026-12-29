import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";

export type ReplyAttempt = {
  attemptedAt: Date;
  ended: { endedAt: Date; conclusion: LlmAttemptConclusion } | undefined;
};
