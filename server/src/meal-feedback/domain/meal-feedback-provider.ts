import type { R } from "@praha/byethrow";
import type { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import type { LlmCallError } from "../../domain/llm-call-error";
import type { LlmCallInvalidResponseError } from "../../domain/llm-call-invalid-response-error";
import type { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import type { TokenUsage } from "../../domain/token-usage";
import type { MealFeedbackRequest } from "./meal-feedback-request";

export type MealFeedbackProvider = {
  writeFeedback: (
    request: MealFeedbackRequest,
    signal: AbortSignal,
  ) => R.ResultAsync<
    { body: string; usage: TokenUsage },
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
};
