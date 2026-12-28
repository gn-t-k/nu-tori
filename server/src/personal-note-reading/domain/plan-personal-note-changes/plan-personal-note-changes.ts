import { match } from "ts-pattern";
import type { RecordId } from "../../../domain/record-id";
import { canChangePersonalNotes } from "../../../personal-note/domain/can-change-personal-notes";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import { toPersonalNoteBody } from "../../../personal-note/domain/to-personal-note-body";
import type { ReadPersonalNoteChange } from "../../../reply/domain/conversation-provider";

export type PlannedPersonalNoteChange =
  | { type: "added"; body: string }
  | { type: "replaced"; noteId: RecordId; previousBody: string; body: string }
  | { type: "removed"; noteId: RecordId; previousBody: string }
  | { type: "asked"; body: string };

export const planPersonalNoteChanges = ({
  readChanges,
  givenNotes,
  currentNotes,
  openQuestionBodies,
  asksHealthConditions,
}: {
  readChanges: readonly ReadPersonalNoteChange[];
  givenNotes: readonly PersonalNote[];
  currentNotes: readonly PersonalNote[];
  openQuestionBodies: readonly string[];
  asksHealthConditions: boolean;
}): PlannedPersonalNoteChange[] => {
  const planned: PlannedPersonalNoteChange[] = [];
  const knownBodies = new Set([...currentNotes.map(({ body }) => body), ...openQuestionBodies]);
  const touchedNoteIds = new Set<RecordId>();
  let plannedNotes: readonly { id?: RecordId; body: string }[] = currentNotes;

  const claimNewBody = (text: string): string | undefined => {
    const body = toPersonalNoteBody(text);
    if (body === undefined || knownBodies.has(body)) {
      return undefined;
    }
    knownBodies.add(body);
    return body;
  };
  const claimNote = (noteId: RecordId): PersonalNote | undefined => {
    const note = currentNotes.find(({ id }) => id === noteId);
    const given = givenNotes.find(({ id }) => id === noteId);
    if (note === undefined || note.body !== given?.body || touchedNoteIds.has(noteId)) {
      return undefined;
    }
    touchedNoteIds.add(noteId);
    return note;
  };

  for (const change of readChanges) {
    match(change)
      .with({ type: "add" }, ({ body: text }) => {
        const body = claimNewBody(text);
        if (body === undefined) {
          return;
        }
        const nextNotes = [...plannedNotes, { body }];
        if (canChangePersonalNotes(plannedNotes, nextNotes)) {
          plannedNotes = nextNotes;
          planned.push({ type: "added", body });
        }
      })
      .with({ type: "replace" }, ({ noteId, body: text }) => {
        const body = claimNewBody(text);
        const note = body === undefined ? undefined : claimNote(noteId);
        if (body === undefined || note === undefined) {
          return;
        }
        const nextNotes = plannedNotes.map((held) =>
          held.id === noteId ? { ...held, body } : held,
        );
        if (canChangePersonalNotes(plannedNotes, nextNotes)) {
          plannedNotes = nextNotes;
          planned.push({ type: "replaced", noteId, previousBody: note.body, body });
        }
      })
      .with({ type: "remove" }, ({ noteId }) => {
        const note = claimNote(noteId);
        if (note !== undefined) {
          plannedNotes = plannedNotes.filter(({ id }) => id !== noteId);
          planned.push({ type: "removed", noteId, previousBody: note.body });
        }
      })
      .with({ type: "ask" }, ({ body: text }) => {
        const body = asksHealthConditions ? claimNewBody(text) : undefined;
        if (
          body !== undefined &&
          canChangePersonalNotes(plannedNotes, [...plannedNotes, { body }])
        ) {
          planned.push({ type: "asked", body });
        }
      })
      .exhaustive();
  }
  return planned;
};
