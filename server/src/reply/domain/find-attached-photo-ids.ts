import type { RecordId } from "../../domain/record-id";
import type { ReplyContext } from "./reply-context";
import { maximumViewedPhotos } from "./view-photos";

// 続けて尋ねられたときに、AI がツールで見直さずに答えることがあるので、直前の写真は初めから渡す（#1558）
export const findAttachedPhotoIds = ({
  window,
  newUtterance,
}: Pick<ReplyContext, "window" | "newUtterance">): readonly RecordId[] => {
  if (newUtterance.photoIds.length > 0) {
    return newUtterance.photoIds;
  }
  const earlier = window.findLast(
    (entry) => entry.type === "user_utterance" && entry.photoIds.length > 0,
  );
  return earlier?.type === "user_utterance" &&
    countMinutesBetween(earlier.at, newUtterance.at) <= attachedMinutes
    ? earlier.photoIds.slice(0, maximumViewedPhotos)
    : [];
};

const attachedMinutes = 60;

const countMinutesBetween = (from: string, to: string): number =>
  (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000;
