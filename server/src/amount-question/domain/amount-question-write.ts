import type { RecordId } from "../../domain/record-id";

export type AmountQuestionWrite = {
  id: RecordId;
  type: "answer_amount_question";
  mealId: RecordId;
  grams: number;
};
