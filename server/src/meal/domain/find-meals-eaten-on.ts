import { addDays } from "../../domain/add-days";
import type { CalendarDayRange } from "../../domain/calendar-day-range";
import { computeEatenDay } from "./compute-eaten-day";
import type { MealStore } from "./meal-store";

export const findMealsEatenOn = (
  store: Pick<MealStore, "findEatenBetween">,
  { firstDay, lastDay }: CalendarDayRange,
): ReturnType<MealStore["findEatenBetween"]> =>
  store
    .findEatenBetween(
      new Date(`${addDays(firstDay, -1)}T00:00:00Z`),
      new Date(`${addDays(lastDay, 2)}T00:00:00Z`),
    )
    .filter((meal) => {
      const eatenDay = computeEatenDay(meal);
      return firstDay <= eatenDay && eatenDay <= lastDay;
    });
