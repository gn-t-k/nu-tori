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
      // 提供元の応答のエラーは表とログに書かず Sentry に包まずに送るだけ（応答の本文に記録の中身が入りうる。ADR-0017）
      providerError: unknown;
    };
