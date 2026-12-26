import { match } from "ts-pattern";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { WriteKind } from "../../domain/sync-ledger/write-kind";
import { editPersonalNotes } from "../../personal-note/domain/edit-personal-notes";
import type { PersonalNoteChange, PersonalNoteReading } from "./personal-note-reading";
import type { StoredPersonalNoteChange } from "./personal-note-reading-store";
import {
  type PersonalNoteReadingWrite,
  personalNoteReadingWriteTypes,
} from "./personal-note-reading-write";

export const createPersonalNoteReadingKind = (
  stores: PersonalNoteReadingKindStores,
  receivedAt: Date,
): RecordKind<
  "personal_note_reading",
  PersonalNoteReadingWrite,
  PersonalNoteReading,
  AddedRecordType
> => ({
  name: "personal_note_reading",
  writes: {
    isWrite: (write): write is PersonalNoteReadingWrite =>
      personalNoteReadingWriteTypes.includes(write.type),
    // 断ると sync_write_rejected で種類が PostHog に届き、病名などを聞いた人だと分かるので、断らない
    decide: (write) =>
      match(write)
        .with({ type: "answer_personal_note_question" }, (answer) =>
          decideAnswer(stores, answer, receivedAt),
        )
        .with({ type: "undo_personal_note_change" }, (undo) => decideUndo(stores, undo, receivedAt))
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: (sentTextId) => {
    const changes = stores.personalNoteReading.findChanges(sentTextId).map(toChange);
    return changes.length === 0
      ? { status: "absent" }
      : { status: "value", value: { sentTextId, changes } };
  },
});

type AddedRecordType = "personal_note" | "personal_note_reading";

type PersonalNoteReadingKindStores = Pick<RecordKindStores, "personalNote" | "personalNoteReading">;

const decideAnswer = (
  stores: PersonalNoteReadingKindStores,
  {
    sentTextId,
    changeId,
    remembers,
  }: Extract<PersonalNoteReadingWrite, { type: "answer_personal_note_question" }>,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const question = findOpenChange(stores, sentTextId, changeId);
  if (question?.type !== "asked") {
    return unchanged("answer", sentTextId);
  }
  const { noteId, body } = question;
  return applied("answer", sentTextId, (addChange) => {
    const notes = editPersonalNotes(stores, addChange);
    if (remembers) {
      stores.personalNoteReading.insertSettlement(changeId, "remembered");
      stores.personalNoteReading.removeChangeBody(changeId);
      // 問いの ID を先に使った・消した書き込みがあれば、それを採る
      if (
        stores.personalNote.find(noteId) === undefined &&
        !stores.personalNote.hasDeletion(noteId)
      ) {
        notes.add({ id: noteId, body }, receivedAt);
      }
      return;
    }
    // どれか1つを断ったら、ほかの答えていない問いも閉じる。何を断ったかを種類で残さず、もう聞かないため
    for (const open of stores.personalNoteReading.findOpenQuestions()) {
      stores.personalNoteReading.insertSettlement(open.id, "declined");
      stores.personalNoteReading.removeChangeBody(open.id);
      notes.forgetBody(open.body);
      addChange({ recordType: "personal_note_reading", recordId: open.sentTextId });
    }
  });
};

const decideUndo = (
  stores: PersonalNoteReadingKindStores,
  {
    sentTextId,
    changeId,
  }: Extract<PersonalNoteReadingWrite, { type: "undo_personal_note_change" }>,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const change = findOpenChange(stores, sentTextId, changeId);
  if (change === undefined || change.type === "asked") {
    return unchanged("undo", sentTextId);
  }
  const { type, noteId, body } = change;
  return applied("undo", sentTextId, (addChange) => {
    const notes = editPersonalNotes(stores, addChange);
    stores.personalNoteReading.insertSettlement(changeId, "undone");
    stores.personalNoteReading.removeChangeBody(changeId);
    match(type)
      .with("replaced", () => {
        notes.replace(noteId, body);
      })
      // 削除の印がある ID は生き返らせないので、新しい ID で作る
      .with("removed", () => {
        notes.add({ id: generateRecordId(), body }, receivedAt);
      })
      .exhaustive();
  });
};

// 答えた・元に戻した・あとから変えた変更は、文の行が消えている
const findOpenChange = (
  stores: PersonalNoteReadingKindStores,
  sentTextId: RecordId,
  changeId: RecordId,
) => {
  const change = stores.personalNoteReading
    .findChanges(sentTextId)
    .find(({ id }) => id === changeId);
  return change === undefined || change.body === undefined || change.type === "added"
    ? undefined
    : { type: change.type, noteId: change.noteId, body: change.body };
};

const unchanged = (writeKind: WriteKind, recordId: RecordId): WriteDecision<AddedRecordType> => ({
  result: "unchanged",
  writeKind,
  recordId,
});

const applied = (
  writeKind: WriteKind,
  recordId: RecordId,
  run: (addChange: Parameters<typeof editPersonalNotes>[1]) => void,
): WriteDecision<AddedRecordType> => ({
  result: "applied",
  writeKind,
  recordId,
  addedChanges: [],
  usageEvents: [],
  commit: (_receiptId, addChange) => {
    run(addChange);
  },
});

const toChange = ({
  id,
  type,
  noteId,
  body,
  settlement,
}: StoredPersonalNoteChange): PersonalNoteChange => {
  if (settlement === "declined" || settlement === "undone") {
    return { id, type: settlement };
  }
  return match(type)
    .returnType<PersonalNoteChange>()
    .with("added", () => ({ id, type: "added", noteId }))
    .with("replaced", "removed", (changed) => ({ id, type: changed, noteId, previousBody: body }))
    .with("asked", () => {
      if (settlement === "remembered") {
        return { id, type: "added", noteId };
      }
      if (body === undefined) {
        throw new Error("答えていない問いに、聞いている文の行が無い");
      }
      return { id, type: "asked", noteId, body };
    })
    .exhaustive();
};
