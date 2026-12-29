import type { CalendarDayRange } from "../../domain/calendar-day-range";
import { formatDate } from "./format-date-time";

export const formatDayWithYear = (calendarDay: string): string =>
  `${calendarDay.slice(0, "YYYY".length)}/${formatDate(calendarDay)}`;

export const formatDaySpan = ({ firstDay, lastDay }: CalendarDayRange): string =>
  firstDay === lastDay
    ? formatDayWithYear(firstDay)
    : `${formatDayWithYear(firstDay)}〜${formatDayWithYear(lastDay)}`;
