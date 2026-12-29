import { remembersFromConversation } from "../../account-settings/domain/remembers-from-conversation";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { canChangePersonalNotes } from "../../personal-note/domain/can-change-personal-notes";
import {
  type AddPersonalNoteChange,
  editPersonalNotes,
} from "../../personal-note/domain/edit-personal-notes";
import type { StoredAmountQuestion } from "./amount-question-store";
import { staplePortions } from "./staple-portions";

export const rememberRepeatedAnswer = (
  stores: Pick<
    RecordKindStores,
    "accountSettings" | "amountQuestion" | "personalNote" | "personalNoteReading"
  >,
  addChange: AddPersonalNoteChange,
  {
    question,
    grams,
    receivedAt,
  }: { question: StoredAmountQuestion; grams: number; receivedAt: Date },
): void => {
  const { mealId, serving, answeredGrams, rememberedNoteId } = question;
  const { rememberedSubject, weighedState } = staplePortions[serving.portion];
  const formatNoteBody = (rememberedGrams: number | undefined): string =>
    `${rememberedSubject}は${weighedState === undefined ? "" : `${weighedState}で`} ${rememberedGrams} g`;
  const notes = editPersonalNotes(stores, addChange);
  if (rememberedNoteId !== undefined && answeredGrams !== grams) {
    const isUntouched =
      stores.personalNote.find(rememberedNoteId)?.body === formatNoteBody(answeredGrams);
    if (isUntouched) {
      notes.remove(rememberedNoteId, receivedAt);
      stores.amountQuestion.forget(question);
    } else {
      stores.amountQuestion.detachRememberedNote(mealId);
    }
  }
  const body = formatNoteBody(grams);
  const currentNotes = stores.personalNote.findAll();
  if (
    stores.amountQuestion.findPreviousAnswer(question) !== grams ||
    stores.amountQuestion.hasRemembered(serving.portion) ||
    !remembersFromConversation(stores.accountSettings.find()) ||
    !canChangePersonalNotes(currentNotes, [...currentNotes, { body }])
  ) {
    return;
  }
  const noteId = generateRecordId();
  notes.add({ id: noteId, body }, receivedAt);
  stores.amountQuestion.remember(question, noteId);
};
