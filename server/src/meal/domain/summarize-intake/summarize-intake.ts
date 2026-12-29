import { findDailyGuideForDay } from "../../../daily-guide/domain/find-daily-guide-for-day";
import { addDays } from "../../../domain/add-days";
import { computeStartOfWeek } from "../../../domain/compute-start-of-week";
import { daysPerWeek } from "../../../domain/days-per-week";
import type { RecordKindStores } from "../../../domain/record-kind-stores";
import { splitCalendarDayRange } from "../../../domain/split-calendar-day-range";
import { toRecordedEnergyIntakes } from "../../../expenditure-estimate/domain/to-recorded-energy-intakes";
import { readMissingMealAnswers } from "../../../missing-meal-question/domain/read-missing-meal-answers";
import { findRecordedMealDays } from "../../../weekly-review/domain/find-recorded-meal-days";
import { computeEatenDay } from "../compute-eaten-day";
import { computeMealsNutrientTotal } from "../compute-meals-nutrient-total";
import { findMealsEatenOn } from "../find-meals-eaten-on";
import type { MealContents } from "../meal-contents";
import { readMealsContents } from "../read-meal-contents";
import {
  averageIntakes,
  type DayIntake,
  type IntakeAmounts,
  type IntakeSummary,
  type IntakeSummaryQuery,
} from "./average-intakes";

export const summarizeIntake = (
  stores: Parameters<typeof readMealsContents>[0] &
    Pick<RecordKindStores, "goal" | "dailyGuide" | "missingMealQuestion">,
  query: IntakeSummaryQuery,
  today: string,
): IntakeSummary => {
  const { firstDay, lastDay } = query.days;
  const reviewedMondays = splitCalendarDayRange(query.days, "week").map((week) =>
    addDays(computeStartOfWeek(week.firstDay), daysPerWeek),
  );
  const meals = readMealsContents(
    stores,
    findMealsEatenOn(stores.meal, {
      firstDay: addDays(firstDay, -comparedDaysBefore),
      lastDay: addDays(lastDay, daysPerWeek - 1),
    }).map(({ id }) => id),
  );
  const mealsOfDays = Map.groupBy(
    meals.filter(({ meal }) => {
      const eatenDay = computeEatenDay(meal);
      return firstDay <= eatenDay && eatenDay <= lastDay;
    }),
    ({ meal }) => computeEatenDay(meal),
  );
  const energyIntakes = toRecordedEnergyIntakes(meals).filter(
    ({ calendarDay }) => calendarDay < today,
  );
  const missingMealAnswers = readMissingMealAnswers(stores.missingMealQuestion);
  const daysToAverage = reviewedMondays
    .flatMap(
      (monday) => findRecordedMealDays(monday, energyIntakes, missingMealAnswers).fullyRecordedDays,
    )
    .flatMap(({ calendarDay }) => {
      const mealsOfDay = mealsOfDays.get(calendarDay);
      return mealsOfDay === undefined ? [] : [{ calendarDay, meals: mealsOfDay }];
    });
  return averageIntakes([...mealsOfDays.keys()], toDayIntakes(stores, daysToAverage), query);
};

const comparedDaysBefore = 28;

const toDayIntakes = (
  stores: Pick<RecordKindStores, "goal" | "dailyGuide">,
  days: readonly { calendarDay: string; meals: readonly MealContents[] }[],
): DayIntake[] => {
  const goals = stores.goal.findAll().map((goal) => ({ ...goal, endedOn: goal.closure?.endedOn }));
  const dailyGuides = stores.dailyGuide.findAll();
  return days.flatMap(({ calendarDay, meals }) => {
    const intake = computeKnownIntake(meals);
    return intake === undefined
      ? []
      : [
          {
            calendarDay,
            intake,
            guide: findDailyGuideForDay(calendarDay, goals, dailyGuides)?.dailyGuide,
          },
        ];
  });
};

const computeKnownIntake = (meals: readonly MealContents[]): IntakeAmounts | undefined => {
  const energy = computeMealsNutrientTotal(meals, "energy_kcal");
  const protein = computeMealsNutrientTotal(meals, "protein_g");
  const fat = computeMealsNutrientTotal(meals, "fat_g");
  const carbohydrate = computeMealsNutrientTotal(meals, "carbohydrate_g");
  return energy.type === "exactly" &&
    protein.type === "exactly" &&
    fat.type === "exactly" &&
    carbohydrate.type === "exactly"
    ? {
        energyKcal: energy.value,
        proteinG: protein.value,
        fatG: fat.value,
        carbohydrateG: carbohydrate.value,
      }
    : undefined;
};
