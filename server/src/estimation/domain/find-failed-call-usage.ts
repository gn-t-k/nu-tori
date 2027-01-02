import type { R } from "@praha/byethrow";
import type { TokenUsage } from "../../domain/token-usage";
import type { EstimationProvider } from "./estimation-provider";

export const findFailedCallUsage = (
  error: R.InferFailure<EstimationProvider["identifyDishes"]>,
): TokenUsage | undefined =>
  error.name === "LlmCallInvalidResponseError"
    ? {
        type: "uncached",
        inputTokens: error.usage.inputTokens,
        outputTokens: error.usage.outputTokens,
      }
    : undefined;
