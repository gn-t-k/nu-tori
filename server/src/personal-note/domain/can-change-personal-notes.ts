import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { PersonalNote } from "./personal-note";

type NoteBody = Pick<PersonalNote, "body">;

// 元に戻すか「覚える」と答えると、上限を超えることがある。そのあとも、増やさない書き換えは受け付ける
export const canChangePersonalNotes = (
  currentNotes: readonly NoteBody[],
  nextNotes: readonly NoteBody[],
): boolean =>
  (nextNotes.length <= currentNotes.length ||
    isWithinAcceptedRange("personalNoteCount", nextNotes.length)) &&
  (computeTotalLength(nextNotes) <= computeTotalLength(currentNotes) ||
    isWithinAcceptedRange("personalNoteTotalLength", computeTotalLength(nextNotes)));

const computeTotalLength = (notes: readonly NoteBody[]): number =>
  notes.reduce((sum, { body }) => sum + Array.from(body).length, 0);
