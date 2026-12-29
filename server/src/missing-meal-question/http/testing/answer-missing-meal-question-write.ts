import { generateRecordId } from "../../../domain/record-id";

export const answerMissingMealQuestionWrite = (questionId: string, answer?: string) => ({
  id: generateRecordId(),
  type: "answer_missing_meal_question",
  questionId,
  answer,
});
