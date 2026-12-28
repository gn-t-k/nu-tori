import type Anthropic from "@anthropic-ai/sdk";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import { feedbackInstructions } from "./feedback-instructions";
import { formatFeedbackRequest } from "./format-feedback-request";

export const createSonnetFeedbackRequest = (
  request: MealFeedbackRequest,
): Anthropic.MessageCreateParamsNonStreaming => ({
  model: "claude-sonnet-5-6",
  max_tokens: 2048,
  system: feedbackInstructions,
  messages: [{ role: "user", content: formatFeedbackRequest(request) }],
  output_config: { effort: "low" },
});
