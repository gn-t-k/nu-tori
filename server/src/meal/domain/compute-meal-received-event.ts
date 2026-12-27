import { computeCalendarDay } from "../../domain/compute-calendar-day";
import type { UsageEvent } from "../../domain/usage-event";
import type { Meal } from "./meal";
import type { MealReceivedEntry } from "./meal-received-entry";
import type { MealStore } from "./meal-store";

export const computeMealReceivedEvent = (
  store: MealStore,
  meal: Meal,
  entry: MealReceivedEntry,
): Extract<UsageEvent, { name: "meal_received" }> => ({
  name: "meal_received",
  minutesFromEatenToSent: Math.round((meal.sentAt.getTime() - meal.eatenAt.getTime()) / 60_000),
  mealCountOfDay: countMealsOnEatenDay(store, meal) + 1,
  hasCaption: meal.photoIds.length > 0 && meal.sentTextId !== undefined,
  ...entry,
});

const countMealsOnEatenDay = (store: MealStore, meal: Meal): number => {
  const eatenDay = computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds);
  const dayLengthMs = 86_400_000;
  // 時差の範囲は1日より狭いので、UTC でその日の前後1日を引けば、食べた日がその日の食事は漏れない
  const startOfDayInUtc = Date.parse(`${eatenDay}T00:00:00Z`);
  return store
    .findEatenBetween(
      new Date(startOfDayInUtc - dayLengthMs),
      new Date(startOfDayInUtc + 2 * dayLengthMs),
    )
    .filter(
      ({ eatenAt, eatenAtUtcOffsetSeconds }) =>
        computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds) === eatenDay,
    ).length;
};
