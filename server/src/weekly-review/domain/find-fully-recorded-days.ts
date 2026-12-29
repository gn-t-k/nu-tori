import { excludePartiallyRecordedDays } from "../../expenditure-estimate/domain/exclude-partially-recorded-days";
import type { RecordedEnergyIntake } from "../../expenditure-estimate/domain/recorded-energy-intake";
import { mainMealSlots } from "../../meal/domain/meal-slot";
import type { MissingMealAnswerOfSlots } from "../../missing-meal-question/domain/missing-meal-question";
import { excludeDaysMissingUsualMeal } from "./exclude-days-missing-usual-meal";

export const findFullyRecordedDays = (
  days: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): RecordedEnergyIntake[] => {
  const comparedDays = days.map((day) => omitSkippedMeals(day, missingMealAnswers));
  const daysWithUsualMeals = toCalendarDays(excludeDaysMissingUsualMeal(comparedDays));
  const daysWithUsualAmount = toCalendarDays(excludePartiallyRecordedDays(comparedDays));
  return days.filter(
    (day) =>
      daysWithUsualMeals.has(day.calendarDay) &&
      daysWithUsualAmount.has(day.calendarDay) &&
      !isMissingForgottenMeal(day, missingMealAnswers),
  );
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
