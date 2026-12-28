import type { RecordId } from "../../domain/record-id";
import type { StapleServing } from "./staple-serving";

export type AmountQuestionStore = {
  find: (mealId: RecordId) => StoredAmountQuestion | undefined;
  findLatest: (count: number) => StoredAmountQuestion[];
  findLatestAskedAt: () => Date | undefined;
  findPreviousAnswer: (question: StoredAmountQuestion) => number | undefined;
  hasRemembered: (portion: StapleServing["portion"]) => boolean;
  insert: (question: NewAmountQuestion) => void;
  saveAnswer: (mealId: RecordId, answer: { grams: number; answeredAt: Date }) => void;
  remember: (question: StoredAmountQuestion, noteId: RecordId) => void;
  forget: (question: StoredAmountQuestion) => void;
  detachRememberedNote: (mealId: RecordId) => void;
};

export type NewAmountQuestion = {
  mealId: RecordId;
  ingredientId: RecordId;
  serving: StapleServing;
  estimatedGrams: number;
  askedAt: Date;
};

export type StoredAmountQuestion = NewAmountQuestion & {
  answeredGrams: number | undefined;
  rememberedNoteId: RecordId | undefined;
};
