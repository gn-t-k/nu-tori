import { generateRecordId } from "../../../domain/record-id";

export const deletePersonalNoteWrite = (personalNoteId: string) => ({
  id: generateRecordId(),
  type: "delete_personal_note",
  personalNoteId,
});
