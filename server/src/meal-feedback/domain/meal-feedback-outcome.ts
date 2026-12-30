import type { LlmAttemptFailure } from "../../domain/llm-attempt-failure";
import type { TokenUsage } from "../../domain/token-usage";

export type MealFeedbackOutcome = { usage: TokenUsage | undefined } & (
  | { result: "written" | "meal_deleted" | "records_changed" | "turned_off" }
  | LlmAttemptFailure
);
