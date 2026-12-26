import { generateRecordId } from "../../../domain/record-id";

export const createPersonalNoteWrite = (personalNote: { id: string; body: string }) => ({
  id: generateRecordId(),
  type: "create_personal_note",
  personalNote,
});
