import { millisecondsPerDay } from "./milliseconds-per-day";

export const countDaysBetween = (fromDay: string, toDay: string): number =>
  Math.round(
    (Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / millisecondsPerDay,
  );
