import type { MealFeedbackTopic } from "./meal-feedback-topic";

export type MealFeedbackRequest = {
  topic: MealFeedbackTopic;
  facts: readonly string[];
  recentBodies: readonly string[];
};
