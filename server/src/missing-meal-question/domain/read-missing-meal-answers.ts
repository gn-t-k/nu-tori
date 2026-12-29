import type { MissingMealAnswerOfSlots } from "./missing-meal-question";
import type { MissingMealQuestionStore } from "./missing-meal-question-store";

export const readMissingMealAnswers = (
  store: Pick<MissingMealQuestionStore, "findAll">,
): MissingMealAnswerOfSlots =>
  Object.fromEntries(store.findAll().map(({ slot, answer }) => [slot, answer]));
