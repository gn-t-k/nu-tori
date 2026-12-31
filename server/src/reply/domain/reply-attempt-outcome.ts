import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import type { LlmAttemptFailure } from "../../domain/llm-attempt-failure";
import type { RecordId } from "../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../domain/token-usage";
import type { CorrectableMeal } from "./correctable-meal";
import type { MealRepeatWrite } from "./plan-meal-repeats";

export type ReplyAttemptOutcome =
  | {
      result: "succeeded";
      body: string;
      mealIds: readonly RecordId[];
      mealCorrections: readonly MealCorrection[];
      removedMealIds: readonly RecordId[];
      answeredMeals: readonly CorrectableMeal[];
      mealRepeats: readonly MealRepeatWrite[];
      usage: CachedTokenUsage;
    }
  | (LlmAttemptFailure & { usage: TokenUsage | CachedTokenUsage | undefined });
