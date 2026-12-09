import type { EstimatedDish } from "./estimated-dish";
import type { EstimationAttemptUsage } from "./estimation-attempt-usage";

export type EstimationAttemptOutcome =
  | {
      result: "succeeded";
      dishes: EstimatedDish[];
      writtenMeals: EstimatedWrittenMeals | undefined;
      usage: EstimationAttemptUsage;
    }
  | {
      result: "timed_out" | "invalid_response";
      failedStage: "identify_dishes" | "match_ingredients";
      usage: EstimationAttemptUsage;
    }
  | {
      result: "provider_error" | "bad_request";
      failedStage: "identify_dishes" | "match_ingredients";
      usage: EstimationAttemptUsage;
      errorType: string;
      providerError: unknown;
    };

export type EstimatedWrittenMeals = {
  eatenAt: Date;
  laterMeals: { eatenAt: Date; dishes: EstimatedDish[] }[];
};
