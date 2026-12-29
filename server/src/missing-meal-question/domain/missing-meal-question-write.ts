import type { RecordId } from "../../domain/record-id";
import type { MissingMealAnswer } from "./missing-meal-question";

export type MissingMealQuestionWrite = {
  id: RecordId;
  type: "answer_missing_meal_question";
  questionId: RecordId;
  answer: MissingMealAnswer | undefined;
};
