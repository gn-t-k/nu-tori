import fullyRecordedDays from "../../../../shared/fully-recorded-days.json";
import { addDays } from "../../domain/add-days";
import type { CalendarDayRange } from "../../domain/calendar-day-range";
import { daysPerWeek } from "../../domain/days-per-week";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { toRecordedEnergyIntakes } from "../../expenditure-estimate/domain/to-recorded-energy-intakes";
import { readMissingMealAnswers } from "../../missing-meal-question/domain/read-missing-meal-answers";
import { findFullyRecordedDays } from "../../weekly-review/domain/find-fully-recorded-days";
import { computeEatenDay } from "./compute-eaten-day";
import { findMealsEatenOn } from "./find-meals-eaten-on";
import type { MealContents } from "./meal-contents";
import { readMealsContents } from "./read-meal-contents";

export type RecordedDay = { calendarDay: string; meals: readonly MealContents[] };

export const readDaysToAverage = (
  stores: Parameters<typeof readMealsContents>[0] & Pick<RecordKindStores, "missingMealQuestion">,
  days: CalendarDayRange,
  today: string,
): { recordedDays: readonly RecordedDay[]; daysToAverage: readonly RecordedDay[] } => {
  const { firstDay, lastDay } = days;
  const meals = readMealsContents(
    stores,
    findMealsEatenOn(stores.meal, {
      firstDay: addDays(firstDay, -fullyRecordedDays.comparedDaysBefore),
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
  return {
    recordedDays: [...mealsOfDays].map(([calendarDay, mealsOfDay]) => ({
      calendarDay,
      meals: mealsOfDay,
    })),
    daysToAverage: findFullyRecordedDays(days, energyIntakes, missingMealAnswers).flatMap(
      (calendarDay) => {
        const mealsOfDay = mealsOfDays.get(calendarDay);
        return mealsOfDay === undefined ? [] : [{ calendarDay, meals: mealsOfDay }];
      },
    ),
  };
};
