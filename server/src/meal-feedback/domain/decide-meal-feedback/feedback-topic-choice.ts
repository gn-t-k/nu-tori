import type { FeedbackNutrient } from "../feedback-nutrient";
import type { MealFeedbackTopic } from "../meal-feedback-topic";
import type { MealSuggestionReason } from "../meal-suggestion-reason";

export type FeedbackTopicChoice = {
  topic: MealFeedbackTopic;
  nutrient: FeedbackNutrient | undefined;
  suggestionReason: MealSuggestionReason | undefined;
  facts: readonly string[];
};
