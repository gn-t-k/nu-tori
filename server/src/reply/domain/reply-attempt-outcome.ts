import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { RecordId } from "../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../domain/token-usage";
import type { CorrectableMeal } from "./correctable-meal";

export type ReplyAttemptOutcome =
  | {
      result: "succeeded";
      body: string;
      mealIds: readonly RecordId[];
      mealCorrections: readonly MealCorrection[];
      correctableMeals: readonly CorrectableMeal[];
      usage: CachedTokenUsage;
    }
  | { result: "timed_out"; usage: undefined }
  | { result: "invalid_response"; usage: TokenUsage | CachedTokenUsage | undefined }
  | {
      result: "provider_error" | "bad_request";
      usage: undefined;
      errorType: string;
      // 本文を観測に足さない（docs/agents/server-llm.md、ADR-0017）
      providerError: unknown;
    };
