import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { remembersFromConversation } from "../../account-settings/domain/remembers-from-conversation";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { LlmCallError } from "../../domain/llm-call-error";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { editPersonalNotes } from "../../personal-note/domain/edit-personal-notes";
import type { ConversationProvider } from "../../reply/domain/conversation-provider";
import type { NewPersonalNoteChange } from "./personal-note-reading-store";
import {
  type PlannedPersonalNoteChange,
  planPersonalNoteChanges,
} from "./plan-personal-note-changes";

// 1回のアラームで1つだけ読む。あいだに届いた文章の読み分けと返事を待たせないため
export const readPersonalNotes = async (
  writeRecordChanges: RecordChangeWriter,
  stores: PersonalNoteReadingStores,
  deps: { provider: ConversationProvider },
): Promise<{ providerErrors: unknown[] }> => {
  const [sentText] = stores.personalNoteReading.findRepliedUnread();
  if (sentText === undefined) {
    return { providerErrors: [] };
  }
  // 途中で止まっても読み直さないよう、呼ぶ前に書く
  stores.personalNoteReading.insertReading(sentText.id, new Date());
  if (!remembersFromConversation(stores.accountSettings.find())) {
    return { providerErrors: [] };
  }
  const givenNotes = stores.personalNote.findAll();
  // SDK が投げるエラーの文には応答の一部が載る。Sentry に送らないよう、型だけの失敗にする
  const read = await deps.provider
    .readPersonalNoteChanges({ body: sentText.body, notes: givenNotes })
    .catch(() => R.fail(new LlmCallError({ errorType: "invalid_response" })));
  if (R.isFailure(read)) {
    return { providerErrors: [read.error.cause ?? read.error] };
  }
  writeRecordChanges(({ addChange }) => {
    const settings = stores.accountSettings.find();
    if (!remembersFromConversation(settings)) {
      return;
    }
    const planned = planPersonalNoteChanges({
      readChanges: read.value.changes,
      givenNotes,
      currentNotes: stores.personalNote.findAll(),
      openQuestionBodies: stores.personalNoteReading.findOpenQuestions().map(({ body }) => body),
      asksHealthConditions: settings?.remembersHealthConditions !== false,
    });
    if (planned.length === 0) {
      return;
    }
    const notes = editPersonalNotes(stores, addChange);
    for (const [positionInReading, change] of planned.entries()) {
      stores.personalNoteReading.insertChange({
        id: generateRecordId(),
        sentTextId: sentText.id,
        positionInReading,
        ...applyChange(notes, change, new Date()),
      });
    }
    addChange({ recordType: "personal_note_reading", recordId: sentText.id });
  });
  return { providerErrors: [] };
};

type PersonalNoteReadingStores = Pick<
  RecordKindStores,
  "accountSettings" | "personalNote" | "personalNoteReading"
>;

type AppliedChange = { noteId: RecordId } & (
  | Pick<Extract<NewPersonalNoteChange, { type: "added" }>, "type" | "body">
  | Pick<Exclude<NewPersonalNoteChange, { type: "added" }>, "type" | "body">
);

const applyChange = (
  notes: ReturnType<typeof editPersonalNotes>,
  change: PlannedPersonalNoteChange,
  at: Date,
): AppliedChange =>
  match(change)
    .returnType<AppliedChange>()
    .with({ type: "added" }, ({ type, body }) => {
      const noteId = generateRecordId();
      notes.add({ id: noteId, body }, at);
      return { type, noteId, body: undefined };
    })
    .with({ type: "replaced" }, ({ type, noteId, previousBody, body }) => {
      notes.replace(noteId, body);
      return { type, noteId, body: previousBody };
    })
    .with({ type: "removed" }, ({ type, noteId, previousBody }) => {
      notes.remove(noteId, at);
      return { type, noteId, body: previousBody };
    })
    .with({ type: "asked" }, ({ type, body }) => ({ type, noteId: generateRecordId(), body }))
    .exhaustive();
