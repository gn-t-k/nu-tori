import { addDays } from "../../../domain/add-days";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { computeReviewWeekRange } from "../compute-review-week-range";
import { findFullyRecordedDays } from "../find-fully-recorded-days";

export const findRecordedMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): { recordedDays: RecordedEnergyIntake[]; fullyRecordedDays: RecordedEnergyIntake[] } => {
  const { weekEnd, isInWeek } = computeReviewWeekRange(reviewedMonday);
  const windowStart = addDays(reviewedMonday, -partialDayWindowDays);
  const daysInWindow = recordedEnergyIntakes.filter(
    ({ calendarDay }) => windowStart <= calendarDay && calendarDay <= weekEnd,
  );
  const fullyRecordedDays = new Set(findFullyRecordedDays(daysInWindow, missingMealAnswers));
  const recordedDays = daysInWindow.filter(({ calendarDay }) => isInWeek(calendarDay));
  return {
    recordedDays,
    fullyRecordedDays: recordedDays.filter((day) => fullyRecordedDays.has(day)),
  };
};

const partialDayWindowDays = 28;
