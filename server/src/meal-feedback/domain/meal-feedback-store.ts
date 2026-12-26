import type { RecordId } from "../../domain/record-id";
import type { FeedbackNutrient } from "./feedback-nutrient";
import type { MealFeedback } from "./meal-feedback";
import type { MealFeedbackTopic } from "./meal-feedback-topic";
import type { MealSuggestionReason } from "./meal-suggestion-reason";

export type MealFeedbackStore = {
  find: (mealId: RecordId) => MealFeedback | undefined;
  hasDecision: (mealId: RecordId) => boolean;
  findDecidedSince: (from: Date) => DecidedFeedback[];
  findWrittenSince: (from: Date) => { mealId: RecordId; body: string; writtenAt: Date }[];
  countCallsAfter: (after: Date) => number;
  hasSettingQuestion: () => boolean;
  insertDecision: (decision: {
    mealId: RecordId;
    decidedAt: Date;
    chosen: ChosenTopic | undefined;
  }) => void;
  insertCall: (call: { id: RecordId; startedAt: Date }) => void;
  insertFeedback: (feedback: { mealId: RecordId; body: string; writtenAt: Date }) => void;
  insertSettingQuestion: (question: { mealId: RecordId; askedAt: Date }) => void;
};

type ChosenTopic = {
  topic: MealFeedbackTopic;
  nutrient: FeedbackNutrient | undefined;
  suggestionReason: MealSuggestionReason | undefined;
};

type DecidedFeedback = ChosenTopic & { decidedAt: Date; body: string };
