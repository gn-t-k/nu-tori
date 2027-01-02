import fullyRecordedDays from "../../../../../shared/fully-recorded-days.json";
import { addDays } from "../../../domain/add-days";
import { excludePartiallyRecordedDays } from "../../../expenditure-estimate/domain/exclude-partially-recorded-days";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import { mainMealSlots } from "../../../meal/domain/meal-slot";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { computeReviewWeekRange } from "../compute-review-week-range";
import { excludeDaysMissingUsualMeal } from "../exclude-days-missing-usual-meal";

export const findRecordedMealDays = (
  reviewedMonday: string,
  recordedEnergyIntakes: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): { recordedDays: RecordedEnergyIntake[]; fullyRecordedDays: RecordedEnergyIntake[] } => {
  const { weekEnd, isInWeek } = computeReviewWeekRange(reviewedMonday);
  const windowStart = addDays(reviewedMonday, -fullyRecordedDays.comparedDaysBefore);
  const daysInWindow = recordedEnergyIntakes.filter(
    ({ calendarDay }) => windowStart <= calendarDay && calendarDay <= weekEnd,
  );
  const comparedDays = daysInWindow.map((day) => omitSkippedMeals(day, missingMealAnswers));
  const daysWithUsualMeals = toCalendarDays(excludeDaysMissingUsualMeal(comparedDays));
  const daysWithUsualAmount = toCalendarDays(excludePartiallyRecordedDays(comparedDays));
  const recordedDays = daysInWindow.filter(({ calendarDay }) => isInWeek(calendarDay));
  return {
    recordedDays,
    fullyRecordedDays: recordedDays.filter(
      (day) =>
        daysWithUsualMeals.has(day.calendarDay) &&
        daysWithUsualAmount.has(day.calendarDay) &&
        !isMissingForgottenMeal(day, missingMealAnswers),
    ),
  };
};

const omitSkippedMeals = (
  { calendarDay, kcal, kcalOfMainSlots }: RecordedEnergyIntake,
  missingMealAnswers: MissingMealAnswerOfSlots,
): RecordedEnergyIntake => {
  const skippedSlots = mainMealSlots
    .map(({ slot }) => slot)
    .filter((slot) => missingMealAnswers[slot] === "skipped");
  return {
    calendarDay,
    kcal: skippedSlots.reduce((rest, slot) => rest - (kcalOfMainSlots[slot] ?? 0), kcal),
    kcalOfMainSlots: Object.fromEntries(
      mainMealSlots.flatMap(({ slot }) =>
        kcalOfMainSlots[slot] === undefined || skippedSlots.includes(slot)
          ? []
          : [[slot, kcalOfMainSlots[slot]]],
      ),
    ),
  };
};

const isMissingForgottenMeal = (
  { kcalOfMainSlots }: RecordedEnergyIntake,
  missingMealAnswers: MissingMealAnswerOfSlots,
): boolean =>
  mainMealSlots.some(
    ({ slot }) => missingMealAnswers[slot] === "forgotten" && kcalOfMainSlots[slot] === undefined,
  );

const toCalendarDays = (days: readonly RecordedEnergyIntake[]): ReadonlySet<string> =>
  new Set(days.map(({ calendarDay }) => calendarDay));
