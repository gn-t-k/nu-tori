import type { RecordId } from "../../domain/record-id";
import type { MissingMealAnswer, MissingMealQuestion } from "./missing-meal-question";

export type MissingMealQuestionStore = {
  find: (id: RecordId) => MissingMealQuestion | undefined;
  findAll: () => MissingMealQuestion[];
  insert: (question: Omit<MissingMealQuestion, "answer">) => void;
  saveAnswer: (id: RecordId, answer: { answer: MissingMealAnswer; answeredAt: Date }) => void;
  deleteAnswer: (id: RecordId) => void;
};
