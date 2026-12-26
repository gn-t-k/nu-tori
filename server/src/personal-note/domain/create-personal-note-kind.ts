import { match } from "ts-pattern";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import { editPersonalNotes } from "./edit-personal-notes";
import { maximumPersonalNotes } from "./maximum-personal-notes";
import type { PersonalNote } from "./personal-note";
import { type PersonalNoteWrite, personalNoteWriteTypes } from "./personal-note-write";
import { toPersonalNoteBody } from "./to-personal-note-body";

export const createPersonalNoteKind = (
  stores: PersonalNoteKindStores,
  receivedAt: Date,
): RecordKind<"personal_note", PersonalNoteWrite, PersonalNote, AddedRecordType> => ({
  name: "personal_note",
  writes: {
    isWrite: (write): write is PersonalNoteWrite => personalNoteWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "create_personal_note" }, ({ personalNote }) =>
          decideCreate(stores, personalNote, receivedAt),
        )
        .with({ type: "update_personal_note" }, ({ personalNote }) =>
          decideUpdate(stores, personalNote, receivedAt),
        )
        .with({ type: "delete_personal_note" }, ({ personalNoteId }) =>
          decideDelete(stores, personalNoteId, receivedAt),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (recordId) => readStoredRecord(stores.personalNote, recordId),
});

type AddedRecordType = "personal_note" | "personal_note_reading";

type PersonalNoteKindStores = Pick<RecordKindStores, "personalNote" | "personalNoteReading">;

const decideCreate = (
  stores: PersonalNoteKindStores,
  { id, body: text }: { id: RecordId; body: string },
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  if (stores.personalNote.hasDeletion(id)) {
    return { result: "ignored_tombstone", writeKind: "create", recordId: id };
  }
  if (stores.personalNote.find(id) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: id };
  }
  const body = toPersonalNoteBody(text);
  if (body === undefined || stores.personalNote.findAll().length >= maximumPersonalNotes) {
    return rejectWrite("create", id, "out_of_range");
  }
  return {
    result: "applied",
    writeKind: "create",
    recordId: id,
    addedChanges: [],
    usageEvents: [],
    commit: (_receiptId, addChange) => {
      editPersonalNotes(stores, addChange).add({ id, body }, receivedAt);
    },
  };
};

const decideUpdate = (
  stores: PersonalNoteKindStores,
  { id, body: text }: { id: RecordId; body: string },
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const isGone = stores.personalNote.find(id) === undefined;
  // 会話が消したものは、使う人が消すか元に戻すまで、元に戻せる変更に残る
  if (isGone && stores.personalNoteReading.findUndoableChanges(id).length === 0) {
    return rejectWrite("update", id, "record_not_found");
  }
  const body = toPersonalNoteBody(text);
  if (body === undefined) {
    return rejectWrite("update", id, "out_of_range");
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId: id,
    addedChanges: [],
    usageEvents: [],
    commit: (_receiptId, addChange) => {
      const notes = editPersonalNotes(stores, addChange);
      if (isGone) {
        // 削除の印がある ID は生き返らせないので、新しい ID で作る
        notes.remove(id, receivedAt);
        notes.add({ id: generateRecordId(), body }, receivedAt);
        return;
      }
      notes.replace(id, body);
    },
  };
};

// 会話が先に消していても受け付ける。元に戻すための前の文を、使う人が消した印として消すため
const decideDelete = (
  stores: PersonalNoteKindStores,
  id: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => ({
  result: "applied",
  writeKind: "delete",
  recordId: id,
  addedChanges: [],
  usageEvents: [],
  commit: (_receiptId, addChange) => {
    editPersonalNotes(stores, addChange).remove(id, receivedAt);
  },
});
