import type Anthropic from "@anthropic-ai/sdk";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import { feedbackInstructions } from "./feedback-instructions";
import { formatFeedbackRequest } from "./format-feedback-request";

export const createHaikuFeedbackRequest = (
  request: MealFeedbackRequest,
): Anthropic.MessageCreateParamsNonStreaming => ({
  model: "claude-haiku-5-5",
  max_tokens: 4096,
  system: feedbackInstructions,
  messages: [{ role: "user", content: formatFeedbackRequest(request) }],
  output_config: { effort: "medium" },
});
