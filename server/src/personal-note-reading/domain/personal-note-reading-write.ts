import type { RecordId } from "../../domain/record-id";

export type PersonalNoteReadingWrite = {
  id: RecordId;
  sentTextId: RecordId;
  changeId: RecordId;
} & (
  | { type: "answer_personal_note_question"; remembers: boolean }
  | { type: "undo_personal_note_change" }
);

export const personalNoteReadingWriteTypes: readonly string[] = [
  "answer_personal_note_question",
  "undo_personal_note_change",
] satisfies readonly PersonalNoteReadingWrite["type"][];
