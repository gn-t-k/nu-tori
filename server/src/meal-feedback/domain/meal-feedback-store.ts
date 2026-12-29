import type { RecordId } from "../../domain/record-id";
import type { MealFeedback } from "./meal-feedback";
import type { PreviousMealFeedback } from "./meal-feedback-source";

export type MealFeedbackStore = {
  find: (mealId: RecordId) => MealFeedback | undefined;
  hasDecision: (mealId: RecordId) => boolean;
  findDecidedSince: (
    from: Date,
  ) => (Omit<PreviousMealFeedback, "calendarDay"> & { decidedAt: Date })[];
  findWrittenSince: (from: Date) => { mealId: RecordId; body: string; writtenAt: Date }[];
  countCallsAfter: (after: Date) => number;
  hasSettingQuestion: () => boolean;
  insertDecision: (decision: { mealId: RecordId; decidedAt: Date; willWrite: boolean }) => void;
  insertCall: (call: { id: RecordId; startedAt: Date }) => void;
  insertFeedback: (feedback: { mealId: RecordId; body: string; writtenAt: Date }) => void;
  insertSettingQuestion: (question: { mealId: RecordId; askedAt: Date }) => void;
};
