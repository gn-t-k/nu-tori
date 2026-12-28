import type { MealFeedbackPriority } from "./meal-feedback-priority";

export type MealFeedbackTopic = MealFeedbackPriority["type"] | "interest";

// #1380 より前に決めた食事の行に残る話題
export type RetiredMealFeedbackTopic =
  | "persistent_imbalance"
  | "day_summary"
  | "remaining_energy"
  | "previous_meal_comparison"
  | "energy_breakdown";
