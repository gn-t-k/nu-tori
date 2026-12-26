import { generateRecordId } from "../../../domain/record-id";

export const updatePersonalNoteWrite = (personalNote: { id: string; body: string }) => ({
  id: generateRecordId(),
  type: "update_personal_note",
  personalNote,
});
