import type { RecordId } from "../../domain/record-id";

export type PersonalNoteReading = {
  sentTextId: RecordId;
  changes: readonly PersonalNoteChange[];
};

export type PersonalNoteChange = { id: RecordId } & (
  | { type: "added"; noteId: RecordId }
  | { type: "replaced" | "removed"; noteId: RecordId; previousBody: string | undefined }
  | { type: "asked"; noteId: RecordId; body: string }
  | { type: "declined" }
  | { type: "undone" }
);
