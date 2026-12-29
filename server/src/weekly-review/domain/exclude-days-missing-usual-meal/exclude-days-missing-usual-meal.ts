import { computeMedian } from "../../../domain/compute-median";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import { mainMealSlots } from "../../../meal/domain/meal-slot";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";

export const excludeDaysMissingUsualMeal = (
  recordedDays: readonly RecordedEnergyIntake[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): RecordedEnergyIntake[] => {
  const days = recordedDays.filter(({ kcalOfMainSlots }) =>
    mainMealSlots.every(
      ({ slot }) => missingMealAnswers[slot] !== "forgotten" || kcalOfMainSlots[slot] !== undefined,
    ),
  );
  const minimumDaysToExclude = 7;
  if (days.length < minimumDaysToExclude) {
    return days;
  }
  const usualMeals = findUsualMeals(days).filter(
    ({ slot }) => missingMealAnswers[slot] !== "skipped",
  );
  const daysWithAllUsualMeals = days.filter(({ kcalOfMainSlots }) =>
    usualMeals.every(({ slot }) => kcalOfMainSlots[slot] !== undefined),
  );
  const usualDayKcal =
    daysWithAllUsualMeals.length < minimumDaysToLearn
      ? sumKcal(usualMeals)
      : computeMedian(daysWithAllUsualMeals.map(({ kcal }) => kcal));
  return days.filter(({ kcal, kcalOfMainSlots }) => {
    const missingMeals = usualMeals.filter(({ slot }) => kcalOfMainSlots[slot] === undefined);
    return missingMeals.length === 0 || usualDayKcal - sumKcal(missingMeals) / 2 <= kcal;
  });
};

const findUsualMeals = (days: readonly RecordedEnergyIntake[]) =>
  mainMealSlots.flatMap(({ slot }) => {
    const kcals = days.flatMap(({ kcalOfMainSlots }) => kcalOfMainSlots[slot] ?? []);
    return kcals.length < minimumDaysToLearn || kcals.length * 3 < days.length
      ? []
      : [{ slot, kcal: computeMedian(kcals) }];
  });

const sumKcal = (meals: readonly { kcal: number }[]): number =>
  meals.reduce((sum, { kcal }) => sum + kcal, 0);

const minimumDaysToLearn = 3;
