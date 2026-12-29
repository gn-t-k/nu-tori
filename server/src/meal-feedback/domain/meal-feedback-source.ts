import type { DaySituationSource } from "../../day-situation/domain";
import type { RecordId } from "../../domain/record-id";
import type { MealFeedbackTopic, RetiredMealFeedbackTopic } from "./meal-feedback-topic";

export type MealFeedbackSource = {
  mealId: RecordId;
  day: DaySituationSource;
  previousFeedbacks: readonly PreviousMealFeedback[];
  callCountInLastDay: number;
  personalNotes: readonly string[];
};

export type PreviousMealFeedback = {
  calendarDay: string;
  topic: MealFeedbackTopic | RetiredMealFeedbackTopic;
  body: string;
};
