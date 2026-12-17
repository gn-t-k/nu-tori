import type { PullResult } from "./pull-sync-changes";

export const requireLastSequence = (changes: PullResult["changes"]): number => {
  const last = changes.at(-1);
  if (last === undefined) {
    throw new Error("取りに行った変更が無い");
  }
  return last.sequence;
};
