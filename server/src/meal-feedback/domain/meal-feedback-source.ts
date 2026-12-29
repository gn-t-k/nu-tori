import type { DaySituationSource } from "../../day-situation/domain";
import type { RecordId } from "../../domain/record-id";
import type { GoalDirection } from "../../goal/domain/goal-direction";

export type MealFeedbackSource = {
  mealId: RecordId;
  day: DaySituationSource;
  goalDirection: GoalDirection | undefined;
  previousFeedbacks: readonly PreviousMealFeedback[];
  callCountInLastDay: number;
  personalNotes: readonly string[];
};

export type PreviousMealFeedback = {
  calendarDay: string;
  body: string;
};
