import { millisecondsPerDay } from "./milliseconds-per-day";

export const addDays = (calendarDay: string, days: number): string =>
  new Date(Date.parse(`${calendarDay}T00:00:00Z`) + days * millisecondsPerDay)
    .toISOString()
    .slice(0, "YYYY-MM-DD".length);
