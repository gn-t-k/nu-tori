import type { TokenUsage } from "../../domain/token-usage";

export type EstimationAttemptUsage = {
  identifyDishes: TokenUsage | undefined;
  matchIngredients: TokenUsage | undefined;
};
