import type { TokenUsage } from "../../domain/token-usage";

export type MealFeedbackOutcome =
  // usage は書き直しも合わせた分
  { usage: TokenUsage | undefined } & (
    | {
        result:
          | "written"
          | "meal_deleted"
          | "records_changed"
          | "turned_off"
          | "invalid_response"
          | "timed_out";
      }
    | { result: "provider_error" | "bad_request"; errorType: string; providerError: unknown }
  );
