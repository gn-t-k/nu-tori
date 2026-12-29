import { match, P } from "ts-pattern";
import type { LlmAttemptConclusion } from "./llm-attempt-conclusion";
import type { LlmAttemptFailure } from "./llm-attempt-failure";

export const concludeLlmAttempt = (
  outcome: { result: "succeeded" } | LlmAttemptFailure,
): { conclusion: LlmAttemptConclusion; providerErrors: unknown[] } =>
  match(outcome)
    .returnType<{ conclusion: LlmAttemptConclusion; providerErrors: unknown[] }>()
    .with({ result: P.union("succeeded", "timed_out", "invalid_response") }, ({ result }) => ({
      conclusion: { result },
      providerErrors: [],
    }))
    .with(
      { result: P.union("provider_error", "bad_request") },
      ({ result, errorType, providerError }) => ({
        conclusion: { result, errorType },
        providerErrors: [providerError],
      }),
    )
    .exhaustive();
