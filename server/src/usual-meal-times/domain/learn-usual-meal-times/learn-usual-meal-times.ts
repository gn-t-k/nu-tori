import { computeMedian } from "../../../domain/compute-median";
import { formatLocalDateTime } from "../../../domain/format-local-date-time";
import { parseMinuteOfDay } from "../../../domain/parse-minute-of-day";
import type { Meal } from "../../../meal/domain/meal";
import { computeMealSlot, mainMealSlots } from "../../../meal/domain/meal-slot";
import type { UsualMealTime, UsualMealTimes } from "../usual-meal-times";

export const learnUsualMealTimes = (
  meals: readonly Pick<Meal, "eatenAt" | "eatenAtUtcOffsetSeconds">[],
): UsualMealTimes | undefined => {
  const eatenInOrder = meals
    .map(({ eatenAt, eatenAtUtcOffsetSeconds }) => {
      const [day = "", time = ""] = formatLocalDateTime(eatenAt, eatenAtUtcOffsetSeconds).split(
        "T",
      );
      return { day, time };
    })
    .toSorted((a, b) => a.time.localeCompare(b.time));
  const recordedDayCount = new Set(eatenInOrder.map(({ day }) => day)).size;
  const [first, ...rest] = mainMealSlots.flatMap(({ slot }): UsualMealTime[] => {
    const firstTimeOfDays = new Map(
      eatenInOrder
        .filter(({ time }) => computeMealSlot(time) === slot)
        .toReversed()
        .map(({ day, time }) => [day, time]),
    );
    return firstTimeOfDays.size < minimumDays || firstTimeOfDays.size * 2 < recordedDayCount
      ? []
      : [
          {
            slot,
            minuteOfDay: roundToStep(
              computeMedian([...firstTimeOfDays.values()].map(parseMinuteOfDay)),
            ),
          },
        ];
  });
  return first === undefined ? undefined : { times: [first, ...rest] };
};

const minimumDays = 3;
const stepMinutes = 5;

const roundToStep = (minute: number): number => Math.floor(minute / stepMinutes) * stepMinutes;
