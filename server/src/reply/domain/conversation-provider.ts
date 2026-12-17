import type { R } from "@praha/byethrow";
import type { RecordId } from "../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../domain/token-usage";
import type { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import type { LlmCallError } from "../../domain/llm-call-error";
import type { LlmCallInvalidResponseError } from "../../domain/llm-call-invalid-response-error";
import type { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import type { ReplyContext } from "./reply-context";

export type ConversationProvider = {
  classifySentText: (request: {
    body: string;
  }) => R.ResultAsync<ClassificationResult, LlmCallError>;
  generateReply: (
    request: { context: ReplyContext; onText: (text: string) => void },
    signal: AbortSignal,
  ) => R.ResultAsync<
    GeneratedReply,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
};

export type ClassificationResult = {
  label: ClassificationLabel;
  usage: TokenUsage;
};

export type ClassificationLabel = "meal" | "conversation" | "unsure";

export type GeneratedReply = {
  body: string;
  mealIds: readonly RecordId[];
  usage: CachedTokenUsage;
};
