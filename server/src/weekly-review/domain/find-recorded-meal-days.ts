import { addDays } from "../../domain/add-days";
import { excludePartiallyRecordedDays } from "../../expenditure-estimate/domain/exclude-partially-recorded-days";
import type { RecordedEnergyIntake } from "../../expenditure-estimate/domain/recorded-energy-intake";
import { computeReviewWeekRange } from "./compute-review-week-range";
import { excludeDaysMissingUsualMeal } from "./exclude-days-missing-usual-meal";

export const findRecordedMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
): { recordedDays: RecordedEnergyIntake[]; fullyRecordedDays: RecordedEnergyIntake[] } => {
  const { weekEnd, isInWeek } = computeReviewWeekRange(reviewedMonday);
  const windowStart = addDays(reviewedMonday, -partialDayWindowDays);
  const daysInWindow = recordedEnergyIntakes.filter(
    ({ calendarDay }) => windowStart <= calendarDay && calendarDay <= weekEnd,
  );
  return {
    recordedDays: daysInWindow.filter(({ calendarDay }) => isInWeek(calendarDay)),
    fullyRecordedDays: excludePartiallyRecordedDays(
      excludeDaysMissingUsualMeal(daysInWindow),
    ).filter(({ calendarDay }) => isInWeek(calendarDay)),
  };
};

const partialDayWindowDays = 28;
