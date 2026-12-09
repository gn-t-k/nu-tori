import Anthropic from "@anthropic-ai/sdk";
import type { EstimationProvider } from "../../domain/estimation-provider";
import { createAnthropicEstimationProvider } from "./create-anthropic-estimation-provider";

export const createEstimationProvider = (env: Env, accountId: string): EstimationProvider =>
  createAnthropicEstimationProvider(
    new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 }),
    accountId,
  );
