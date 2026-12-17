import { match } from "ts-pattern";
import type { ReplyAttemptConclusion } from "./reply-attempt";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";

export const concludeReplyAttempt = (
  outcome: ReplyAttemptOutcome,
): { conclusion: ReplyAttemptConclusion; providerErrors: unknown[] } =>
  match(outcome)
    .returnType<{ conclusion: ReplyAttemptConclusion; providerErrors: unknown[] }>()
    .with(
      { result: "succeeded" },
      { result: "timed_out" },
      { result: "invalid_response" },
      ({ result }) => ({ conclusion: { result }, providerErrors: [] }),
    )
    .with(
      { result: "provider_error" },
      { result: "bad_request" },
      ({ result, errorType, providerError }) => ({
        conclusion: { result, errorType },
        providerErrors: [providerError],
      }),
    )
    .exhaustive();
