import { match } from "ts-pattern";
import { changeHealthConditionNoteSetting } from "../../account-settings/domain/change-health-condition-note-setting";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { WriteKind } from "../../domain/sync-ledger/write-kind";
import { canChangePersonalNotes } from "../../personal-note/domain/can-change-personal-notes";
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

type AddedRecordType = "personal_note" | "personal_note_reading" | "account_settings";

type PersonalNoteReadingKindStores = Pick<
  RecordKindStores,
  "personalNote" | "personalNoteReading" | "accountSettings"
>;

const decideAnswer = (
  stores: PersonalNoteReadingKindStores,
  {
    sentTextId,
    changeId,
    remembers,
  }: Extract<PersonalNoteReadingWrite, { type: "answer_personal_note_question" }>,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const question = stores.personalNoteReading
    .findChanges(sentTextId)
    .find(({ id }) => id === changeId);
  if (question?.type !== "asked") {
    return unchanged("answer", sentTextId);
  }
  const { noteId, body, settlement } = question;
  const settings = stores.accountSettings.find();
  const isAlreadyAnswered = remembers
    ? settlement === "remembered"
    : settlement === "declined" && settings?.remembersHealthConditions === false;
  if (isAlreadyAnswered) {
    return unchanged("answer", sentTextId);
  }
  const addsNote =
    remembers &&
    stores.personalNote.find(noteId) === undefined &&
    !stores.personalNote.hasDeletion(noteId);
  const currentNotes = stores.personalNote.findAll();
  if (
    addsNote &&
    body !== undefined &&
    !canChangePersonalNotes(currentNotes, [...currentNotes, { body }])
  ) {
    return unchanged("answer", sentTextId);
  }
  return applied("answer", sentTextId, (addChange, receiptId) => {
    const notes = editPersonalNotes(stores, addChange);
    if (remembers) {
      if (body === undefined) {
        notes.remove(noteId, receivedAt);
        return;
      }
      stores.personalNoteReading.settle(changeId, "remembered");
      stores.personalNoteReading.removeChangeBody(changeId);
      if (addsNote) {
        notes.add({ id: noteId, body }, receivedAt);
      }
      return;
    }
    if (settlement === "remembered") {
      notes.remove(noteId, receivedAt);
      stores.personalNoteReading.settle(changeId, "declined");
      addChange({ recordType: "personal_note_reading", recordId: sentTextId });
    }
    if (settings?.remembersHealthConditions !== false) {
      const settingsId = changeHealthConditionNoteSetting(stores.accountSettings, {
        id: generateRecordId(),
        remembersHealthConditions: false,
        receiptId,
      });
      addChange({ recordType: "account_settings", recordId: settingsId });
    }
    // 何を断ったかを残さないので、断った種類だけを避けて聞くことができない
    for (const open of stores.personalNoteReading.findOpenQuestions()) {
      stores.personalNoteReading.settle(open.id, "declined");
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
  const change = findChangeStillHoldingBody(stores, sentTextId, changeId);
  if (change === undefined || change.type === "asked") {
    return unchanged("undo", sentTextId);
  }
  const { type, noteId, body } = change;
  return applied("undo", sentTextId, (addChange) => {
    const notes = editPersonalNotes(stores, addChange);
    stores.personalNoteReading.settle(changeId, "undone");
    stores.personalNoteReading.removeChangeBody(changeId);
    match(type)
      .with("replaced", () => {
        notes.replace(noteId, body);
      })
      .with("removed", () => {
        notes.addWithNewId(body, receivedAt);
      })
      .exhaustive();
  });
};

const findChangeStillHoldingBody = (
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
  run: (
    addChange: (change: RecordChangeTarget<AddedRecordType>) => void,
    receiptId: WriteReceiptId,
  ) => void,
): WriteDecision<AddedRecordType> => ({
  result: "applied",
  writeKind,
  recordId,
  addedChanges: [],
  usageEvents: [],
  commit: (receiptId, addChange) => {
    run(addChange, receiptId);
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
