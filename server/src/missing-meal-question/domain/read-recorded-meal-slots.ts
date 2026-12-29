import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeMealSlot, type MealSlot } from "../../meal/domain/meal-slot";

export type RecordedMealSlots = { calendarDay: string; slots: readonly MealSlot[] };

export const readRecordedMealSlots = (
  mealStore: RecordKindStores["meal"],
  since: Date,
  until: Date,
): RecordedMealSlots[] => {
  const slotsOfDays = new Map<string, MealSlot[]>();
  for (const { eatenAt, eatenAtUtcOffsetSeconds } of mealStore.findEatenBetween(since, until)) {
    const calendarDay = computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds);
    const slot = computeMealSlot(
      formatLocalDateTime(eatenAt, eatenAtUtcOffsetSeconds).slice("YYYY-MM-DDT".length),
    );
    slotsOfDays.set(calendarDay, [...(slotsOfDays.get(calendarDay) ?? []), slot]);
  }
  return [...slotsOfDays].map(([calendarDay, slots]) => ({ calendarDay, slots }));
};
