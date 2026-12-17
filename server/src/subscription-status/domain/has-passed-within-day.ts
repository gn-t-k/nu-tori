import { millisecondsPerDay } from "../../domain/milliseconds-per-day";

export const hasPassedWithinDay = (time: Date | undefined, now: Date): boolean =>
  time !== undefined &&
  time.getTime() <= now.getTime() &&
  now.getTime() - time.getTime() < millisecondsPerDay;
