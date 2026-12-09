import type { RecordId } from "../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../domain/token-usage";

export type ReplyAttemptOutcome =
  | { result: "succeeded"; body: string; mealIds: readonly RecordId[]; usage: CachedTokenUsage }
  | { result: "timed_out"; usage: undefined }
  | { result: "invalid_response"; usage: TokenUsage | CachedTokenUsage | undefined }
  | {
      result: "provider_error" | "bad_request";
      usage: undefined;
      errorType: string;
      providerError: unknown;
    };
