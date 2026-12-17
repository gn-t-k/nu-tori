import type { PullResult } from "./pull-sync-changes";

export const requireRecordId = (
  changes: PullResult["changes"],
  matches: (change: Change) => boolean,
): string => {
  const found = changes.find(matches);
  if (found === undefined) {
    throw new Error("条件に合う変更が無い");
  }
  return found.recordId;
};

type Change = PullResult["changes"][number];
