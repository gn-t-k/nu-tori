import { addDays } from "../../../domain/add-days";
import type { CalendarDayRange } from "../../../domain/calendar-day-range";
import { computeStartOfWeek } from "../../../domain/compute-start-of-week";
import { daysPerWeek } from "../../../domain/days-per-week";
import { splitCalendarDayRange } from "../../../domain/split-calendar-day-range";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { findRecordedMealDays } from "../find-recorded-meal-days";

export const findFullyRecordedDays = (
  days: CalendarDayRange,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): string[] =>
  splitCalendarDayRange(days, "week")
    .map((week) => addDays(computeStartOfWeek(week.firstDay), daysPerWeek))
    .flatMap(
      (reviewedMonday) =>
        findRecordedMealDays(reviewedMonday, recordedEnergyIntakes, missingMealAnswers)
          .fullyRecordedDays,
    )
    .map(({ calendarDay }) => calendarDay)
    .filter((calendarDay) => days.firstDay <= calendarDay && calendarDay <= days.lastDay);
