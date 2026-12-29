import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { MissingMealQuestion } from "./missing-meal-question";
import type { MissingMealQuestionStore } from "./missing-meal-question-store";
import type { MissingMealQuestionWrite } from "./missing-meal-question-write";

export const createMissingMealQuestionKind = (
  store: MissingMealQuestionStore,
  receivedAt: Date,
): RecordKind<"missing_meal_question", MissingMealQuestionWrite, MissingMealQuestion> => ({
  name: "missing_meal_question",
  writes: {
    isWrite: (write): write is MissingMealQuestionWrite =>
      write.type === "answer_missing_meal_question",
    decide: (write) => decideAnswer(store, write, receivedAt),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: (questionId) => {
    const question = store.find(questionId);
    return question === undefined ? { status: "absent" } : { status: "value", value: question };
  },
});

const decideAnswer = (
  store: MissingMealQuestionStore,
  { questionId, answer }: MissingMealQuestionWrite,
  answeredAt: Date,
): WriteDecision => {
  const question = store.find(questionId);
  if (question === undefined) {
    return rejectWrite("answer", questionId, "record_not_found");
  }
  if (question.answer === answer) {
    return { result: "unchanged", writeKind: "answer", recordId: questionId };
  }
  return {
    result: "applied",
    writeKind: "answer",
    recordId: questionId,
    addedChanges: [],
    usageEvents: question.answer === undefined ? [{ name: "missing_meal_question_answered" }] : [],
    commit: () => {
      if (answer === undefined) {
        store.deleteAnswer(questionId);
      } else {
        store.saveAnswer(questionId, { answer, answeredAt });
      }
    },
  };
};
