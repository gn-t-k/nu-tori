import type { RecordId } from "../../domain/record-id";
import type { MealFeedback } from "./meal-feedback";

export type MealFeedbackStore = {
  find: (mealId: RecordId) => MealFeedback | undefined;
};
