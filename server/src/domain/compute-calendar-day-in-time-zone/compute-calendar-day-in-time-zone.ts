import { computeCalendarDay } from "../compute-calendar-day";
import { computeUtcOffsetSeconds } from "../compute-utc-offset-seconds";

export const computeCalendarDayInTimeZone = (instant: Date, timeZone: string): string =>
  computeCalendarDay(instant, computeUtcOffsetSeconds(instant, timeZone));
