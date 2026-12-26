import type { TokenUsage } from "../../domain/token-usage";

export type MealFeedbackOutcome =
  | { result: "written" | "meal_deleted" | "turned_off" | "invalid_response"; usage: TokenUsage }
  | { result: "timed_out" }
  | { result: "provider_error" | "bad_request"; errorType: string; providerError: unknown };
