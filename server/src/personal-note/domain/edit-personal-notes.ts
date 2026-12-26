import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";

type PersonalNoteEditStores = Pick<RecordKindStores, "personalNote" | "personalNoteReading">;

export type AddPersonalNoteChange = (
  change: RecordChangeTarget<"personal_note" | "personal_note_reading">,
) => void;

// 覚えていることは、ここでだけ変える。前の文の消し忘れと、端末への届け忘れを防ぐため
export const editPersonalNotes = (
  stores: PersonalNoteEditStores,
  addChange: AddPersonalNoteChange,
) => {
  const forgetBodiesOf = (changes: readonly { id: RecordId; sentTextId: RecordId }[]): void => {
    for (const { id, sentTextId } of changes) {
      stores.personalNoteReading.removeChangeBody(id);
      addChange({ recordType: "personal_note_reading", recordId: sentTextId });
    }
  };
  const forgetPreviousBodies = (noteId: RecordId): void => {
    forgetBodiesOf(stores.personalNoteReading.findUndoableChanges(noteId));
  };
  const forgetBody = (body: string): void => {
    forgetBodiesOf(stores.personalNoteReading.findUndoableChangesByBody(body));
  };
  const add = (note: { id: RecordId; body: string }, at: Date): void => {
    stores.personalNote.insert({ ...note, addedAt: at });
    addChange({ recordType: "personal_note", recordId: note.id });
  };
  return {
    forgetBody,
    add,
    // 消したものを戻すとき。削除の印がある ID は生き返らせない
    addWithNewId: (body: string, at: Date): void => {
      add({ id: generateRecordId(), body }, at);
    },
    replace: (id: RecordId, body: string): void => {
      forgetPreviousBodies(id);
      stores.personalNote.updateBody(id, body);
      addChange({ recordType: "personal_note", recordId: id });
    },
    remove: (id: RecordId, at: Date): void => {
      forgetPreviousBodies(id);
      // 同じ文が、別の ID の「元に戻す」に残ることがある
      const note = stores.personalNote.find(id);
      if (note !== undefined) {
        forgetBody(note.body);
      }
      stores.personalNote.remove(id);
      if (!stores.personalNote.hasDeletion(id)) {
        stores.personalNote.insertDeletion(id, at);
      }
      addChange({ recordType: "personal_note", recordId: id });
    },
  };
};
