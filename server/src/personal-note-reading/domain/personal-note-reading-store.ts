import type { RecordId } from "../../domain/record-id";
import type { SentText } from "../../sent-text/domain/sent-text";

export type PersonalNoteReadingStore = {
  insertRequest: (sentTextId: RecordId) => void;
  findRepliedUnread: () => SentText[];
  insertReading: (sentTextId: RecordId, startedAt: Date) => void;
  insertChange: (change: NewPersonalNoteChange) => void;
  findChanges: (sentTextId: RecordId) => StoredPersonalNoteChange[];
  findUndoableChanges: (noteId: RecordId) => { id: RecordId; sentTextId: RecordId }[];
  findUndoableChangesByBody: (body: string) => { id: RecordId; sentTextId: RecordId }[];
  findOpenQuestions: () => { id: RecordId; sentTextId: RecordId; body: string }[];
  hasDeclinedQuestion: () => boolean;
  insertSettlement: (changeId: RecordId, settlement: PersonalNoteChangeSettlement) => void;
  removeChangeBody: (changeId: RecordId) => void;
};

export type NewPersonalNoteChange = {
  id: RecordId;
  sentTextId: RecordId;
  positionInReading: number;
  noteId: RecordId;
} & ({ type: "added"; body: undefined } | { type: "replaced" | "removed" | "asked"; body: string });

export type StoredPersonalNoteChange = {
  id: RecordId;
  noteId: RecordId;
  type: PersonalNoteChangeType;
  body: string | undefined;
  settlement: PersonalNoteChangeSettlement | undefined;
};

export const personalNoteChangeTypes = ["added", "replaced", "removed", "asked"] as const;

type PersonalNoteChangeType = (typeof personalNoteChangeTypes)[number];

export const personalNoteChangeSettlements = ["remembered", "declined", "undone"] as const;

export type PersonalNoteChangeSettlement = (typeof personalNoteChangeSettlements)[number];
