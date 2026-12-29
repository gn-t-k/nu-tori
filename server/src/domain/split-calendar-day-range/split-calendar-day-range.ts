import { addDays } from "../add-days";
import type { CalendarDayRange } from "../calendar-day-range";
import { computeStartOfWeek } from "../compute-start-of-week";

export type CalendarUnit = "day" | "week" | "month";

export const splitCalendarDayRange = (
  { firstDay, lastDay }: CalendarDayRange,
  unit: CalendarUnit,
): CalendarDayRange[] => {
  const ranges: CalendarDayRange[] = [];
  let start = firstDay;
  while (start <= lastDay) {
    const end = findLastDayOfUnit(start, unit);
    ranges.push({ firstDay: start, lastDay: end < lastDay ? end : lastDay });
    start = addDays(end, 1);
  }
  return ranges;
};

const findLastDayOfUnit = (calendarDay: string, unit: CalendarUnit): string => {
  if (unit === "day") {
    return calendarDay;
  }
  if (unit === "week") {
    return addDays(computeStartOfWeek(calendarDay), 6);
  }
  const lastDay = new Date(`${calendarDay.slice(0, "YYYY-MM".length)}-01T00:00:00Z`);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  return lastDay.toISOString().slice(0, "YYYY-MM-DD".length);
};
