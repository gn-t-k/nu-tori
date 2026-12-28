import type { RecordId } from "../../domain/record-id";
import type { AmountChoice } from "./staple-portions";

export type AmountQuestion = {
  ingredientId: RecordId;
  subject: string;
  estimatedGrams: number;
  choices: readonly AmountChoice[];
  answer: { grams: number; rememberedNoteId: RecordId | undefined } | undefined;
};
