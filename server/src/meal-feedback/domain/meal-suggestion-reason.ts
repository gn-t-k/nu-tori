import type { FeedbackNutrient } from "./feedback-nutrient";

export type MealSuggestionReason =
  | "little_remaining"
  | "much_remaining"
  | `${"low" | "high"}_${FeedbackNutrient}`;
