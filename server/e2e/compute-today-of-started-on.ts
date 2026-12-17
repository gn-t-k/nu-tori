import { computeCalendarDayInTimeZone } from "../src/domain/compute-calendar-day-in-time-zone";

export const computeTodayOfStartedOn = (): string =>
  computeCalendarDayInTimeZone(new Date(), "UTC");
