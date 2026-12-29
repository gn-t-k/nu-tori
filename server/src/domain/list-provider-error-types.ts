import type { LlmAttemptConclusion } from "./llm-attempt-conclusion";

export const listProviderErrorTypes = (
  attempts: readonly { ended: { conclusion: LlmAttemptConclusion } | undefined }[],
): string[] => [
  ...new Set(
    attempts.flatMap(({ ended }) =>
      ended !== undefined && "errorType" in ended.conclusion ? [ended.conclusion.errorType] : [],
    ),
  ),
];
