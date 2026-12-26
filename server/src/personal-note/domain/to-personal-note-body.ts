import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";

export const toPersonalNoteBody = (text: string): string | undefined => {
  const body = text.trim();
  return isWithinAcceptedRange("personalNoteBodyTrimmedLength", Array.from(body).length)
    ? body
    : undefined;
};
