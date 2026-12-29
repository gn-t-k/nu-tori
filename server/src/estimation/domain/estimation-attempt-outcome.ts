import type { LlmAttemptFailure } from "../../domain/llm-attempt-failure";
import type { EstimatedDish } from "./estimated-dish";
import type { EstimationAttemptUsage } from "./estimation-attempt-usage";

export type EstimationAttemptOutcome =
  | {
      result: "succeeded";
      dishes: EstimatedDish[];
      writtenMeals: EstimatedWrittenMeals | undefined;
      usage: EstimationAttemptUsage;
    }
  | (LlmAttemptFailure & {
      failedStage: "identify_dishes" | "match_ingredients";
      usage: EstimationAttemptUsage;
    });

export type EstimatedWrittenMeals = {
  eatenAt: Date;
  laterMeals: { eatenAt: Date; dishes: EstimatedDish[] }[];
};
