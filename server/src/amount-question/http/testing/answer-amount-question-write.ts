import { generateRecordId } from "../../../domain/record-id";

export const answerAmountQuestionWrite = (mealId: string, grams: number) => ({
  id: generateRecordId(),
  type: "answer_amount_question",
  mealId,
  grams,
});
