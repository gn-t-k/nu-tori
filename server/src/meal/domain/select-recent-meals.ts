import { addDays } from "../../domain/add-days";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { MealContents } from "./meal-contents";

export type RecentMealDay = "yesterday" | "today";

export type RecentMeal = { day: RecentMealDay; contents: MealContents };

export const selectRecentMeals = (
  meals: readonly MealContents[],
  { sentAt, timeZone }: Pick<SentText, "sentAt" | "timeZone">,
): RecentMeal[] => {
  const today = computeCalendarDayInTimeZone(sentAt, timeZone);
  const days: ReadonlyMap<string, RecentMealDay> = new Map([
    [addDays(today, -1), "yesterday"],
    [today, "today"],
  ]);
  return meals
    .toSorted((a, b) => a.meal.eatenAt.getTime() - b.meal.eatenAt.getTime())
    .flatMap((contents) => {
      const { eatenAt, eatenAtUtcOffsetSeconds } = contents.meal;
      const day = days.get(computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds));
      return day === undefined ? [] : [{ day, contents }];
    });
};
