import { addDays } from "../../domain/add-days";
import { daysPerWeek } from "../../domain/days-per-week";

export const computeReviewWeekRange = (
  reviewedMonday: string,
): { weekStart: string; weekEnd: string; isInWeek: (calendarDay: string) => boolean } => {
  const weekStart = addDays(reviewedMonday, -daysPerWeek);
  const weekEnd = addDays(reviewedMonday, -1);
  return {
    weekStart,
    weekEnd,
    isInWeek: (calendarDay) => weekStart <= calendarDay && calendarDay <= weekEnd,
  };
};
