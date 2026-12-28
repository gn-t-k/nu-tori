import { computeExpiresAt } from "./compute-expires-at";

export const isStale = (checkedAt: Date, now: Date): boolean => now > computeExpiresAt(checkedAt);
