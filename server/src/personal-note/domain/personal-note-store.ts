import type { RecordId } from "../../domain/record-id";
import type { PersonalNote } from "./personal-note";

export type PersonalNoteStore = {
  find: (id: RecordId) => PersonalNote | undefined;
  findAll: () => PersonalNote[];
  hasDeletion: (id: RecordId) => boolean;
  insert: (note: PersonalNote) => void;
  updateBody: (id: RecordId, body: string) => void;
  remove: (id: RecordId) => void;
  insertDeletion: (id: RecordId, deletedAt: Date) => void;
};
