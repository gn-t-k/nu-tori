import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";

export const canAddPersonalNote = (noteCount: number): boolean =>
  isWithinAcceptedRange("personalNoteCount", noteCount + 1);
