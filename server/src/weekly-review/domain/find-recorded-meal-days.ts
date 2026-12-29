import { addDays } from "../../domain/add-days";
import { excludePartiallyRecordedDays } from "../../expenditure-estimate/domain/exclude-partially-recorded-days";
import type { RecordedEnergyIntake } from "../../expenditure-estimate/domain/recorded-energy-intake";
import type { MissingMealAnswerOfSlots } from "../../missing-meal-question/domain/missing-meal-question";
import { computeReviewWeekRange } from "./compute-review-week-range";
import { excludeDaysMissingUsualMeal } from "./exclude-days-missing-usual-meal";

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
  const daysWithUsualMeals = excludeDaysMissingUsualMeal(daysInWindow, missingMealAnswers);
  return {
    recordedDays: daysInWindow.filter(({ calendarDay }) => isInWeek(calendarDay)),
    fullyRecordedDays: excludePartiallyRecordedDays(daysInWindow).filter(
      (day) => isInWeek(day.calendarDay) && daysWithUsualMeals.includes(day),
    ),
  };
};

const partialDayWindowDays = 28;
