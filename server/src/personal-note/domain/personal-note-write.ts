import type { RecordId } from "../../domain/record-id";

export type PersonalNoteWrite = { id: RecordId } & (
  | { type: "create_personal_note"; personalNote: { id: RecordId; body: string } }
  | { type: "update_personal_note"; personalNote: { id: RecordId; body: string } }
  | { type: "delete_personal_note"; personalNoteId: RecordId }
);

export const personalNoteWriteTypes: readonly string[] = [
  "create_personal_note",
  "update_personal_note",
  "delete_personal_note",
] satisfies readonly PersonalNoteWrite["type"][];
