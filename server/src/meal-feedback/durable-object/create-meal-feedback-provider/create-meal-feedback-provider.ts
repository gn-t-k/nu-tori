import Anthropic from "@anthropic-ai/sdk";
import type { MealFeedbackProvider } from "../../domain/meal-feedback-provider";
import { createAnthropicMealFeedbackProvider } from "./create-anthropic-meal-feedback-provider";

export const createMealFeedbackProvider = (env: Env, accountId: string): MealFeedbackProvider =>
  createAnthropicMealFeedbackProvider(
    new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 }),
    accountId,
  );
