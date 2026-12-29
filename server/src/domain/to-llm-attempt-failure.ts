import { match } from "ts-pattern";
import type { LlmAttemptFailure } from "./llm-attempt-failure";
import type { LlmCallBadRequestError } from "./llm-call-bad-request-error";
import type { LlmCallError } from "./llm-call-error";
import type { LlmCallInvalidResponseError } from "./llm-call-invalid-response-error";
import type { LlmCallTimedOutError } from "./llm-call-timed-out-error";

export const toLlmAttemptFailure = (
  error: LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError,
  providerError: unknown,
): LlmAttemptFailure =>
  match(error)
    .returnType<LlmAttemptFailure>()
    .with({ name: "LlmCallError" }, ({ errorType }) => ({
      result: "provider_error",
      errorType,
      providerError,
    }))
    .with({ name: "LlmCallBadRequestError" }, ({ errorType }) => ({
      result: "bad_request",
      errorType,
      providerError,
    }))
    .with({ name: "LlmCallTimedOutError" }, () => ({ result: "timed_out" }))
    .with({ name: "LlmCallInvalidResponseError" }, () => ({ result: "invalid_response" }))
    .exhaustive();
