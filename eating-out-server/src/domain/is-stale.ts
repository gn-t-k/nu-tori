import { computeExpiresAt } from "./compute-expires-at";

export const isStale = (checkedAt: Date, retractedAt: Date | null, now: Date): boolean =>
  retractedAt !== null || now > computeExpiresAt(checkedAt, retractedAt);
