import { computeCalendarDay } from "../../domain/compute-calendar-day";
import type { UsageEvent } from "../../domain/usage-event";
import type { Meal } from "./meal";
import type { MealStore } from "./meal-store";

// 受け取る食事を書く前に呼ぶ。その日の何回目かは、書く食事を含めて数える
export const computeMealReceivedEvent = (
  store: MealStore,
  meal: Meal,
  dishCount: number | undefined,
): Extract<UsageEvent, { name: "meal_received" }> => ({
  name: "meal_received",
  entryMethod: meal.entryMethod,
  minutesFromEatenToSent: Math.round((meal.sentAt.getTime() - meal.eatenAt.getTime()) / 60_000),
  mealCountOfDay: countMealsOnEatenDay(store, meal) + 1,
  dishCount,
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
