import type { DailyGuideAmounts } from "../../daily-guide/domain/daily-guide-amounts";
import { findDailyGuideForDay } from "../../daily-guide/domain/find-daily-guide-for-day";
import { addDays } from "../../domain/add-days";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { MealContents } from "../../meal/domain/meal-contents";
import { readMealsContents } from "../../meal/domain/read-meal-contents";
import type { DaySituationSource, DaySituationSourceMeal } from "./day-situation-source";
import type { MainNutrition } from "./main-nutrition";
import { toSituationDish } from "./to-situation-dish";

export const readDaySituationSource = (
  stores: Pick<
    RecordKindStores,
    | "dailyGuide"
    | "dish"
    | "dishEstimationStatus"
    | "goal"
    | "ingredient"
    | "meal"
    | "mealEstimationStatus"
  >,
  { at, utcOffsetSeconds }: { at: Date; utcOffsetSeconds: number },
  now: Date,
): DaySituationSource => {
  const calendarDay = computeCalendarDay(at, utcOffsetSeconds);
  const firstDay = addDays(calendarDay, -pastDays);
  const findGuideOn = createGuideFinder(stores);
  const today = findGuideOn(calendarDay);
  return {
    calendarDay,
    localTime: formatLocalTime(at, utcOffsetSeconds),
    meals: readMealsContents(
      stores,
      stores.meal
        .findEatenBetween(
          new Date(
            now.getTime() - (pastDays + partialFirstDays + timeZoneMarginDays) * millisecondsPerDay,
          ),
          new Date(now.getTime() + millisecondsPerDay),
        )
        .map(({ id }) => id),
    )
      .flatMap(toSourceMeals)
      .filter((meal) => meal.calendarDay >= firstDay),
    dailyGuide: today?.guide,
    pastDailyGuides: new Map(
      Array.from({ length: pastDays }, (_, index) => addDays(firstDay, index)).flatMap((day) => {
        const guide = findGuideOn(day)?.guide;
        return guide === undefined ? [] : [[day, guide] as const];
      }),
    ),
    restResumesOn: today?.restResumesOn,
  };
};

const pastDays = 14;
const partialFirstDays = 1;
const timeZoneMarginDays = 1;

const formatLocalTime = (instant: Date, utcOffsetSeconds: number): string =>
  formatLocalDateTime(instant, utcOffsetSeconds).slice("YYYY-MM-DDT".length);

const createGuideFinder = (stores: Pick<RecordKindStores, "dailyGuide" | "goal">) => {
  const goals = stores.goal.findAll().map((goal) => ({ ...goal, endedOn: goal.closure?.endedOn }));
  const dailyGuides = stores.dailyGuide.findAll();
  return (
    calendarDay: string,
  ): { guide: MainNutrition | undefined; restResumesOn: string | undefined } | undefined => {
    const found = findDailyGuideForDay(calendarDay, goals, dailyGuides);
    return found === undefined
      ? undefined
      : {
          guide: found.amounts === undefined ? undefined : toMainNutrition(found.amounts),
          restResumesOn: found.rest?.resumesOn,
        };
  };
};

const toMainNutrition = (amounts: DailyGuideAmounts): MainNutrition => ({
  energyKcal: amounts.energyKcal,
  protein: amounts.proteinG,
  fat: amounts.fatG,
  carbohydrate: amounts.carbohydrateG,
});

const toSourceMeals = ({ meal, estimation, dishes }: MealContents): DaySituationSourceMeal[] =>
  hasNothingEaten({ estimation, dishes })
    ? []
    : [
        {
          id: meal.id,
          eatenAt: meal.eatenAt,
          sentAt: meal.sentAt,
          calendarDay: computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds),
          localTime: formatLocalTime(meal.eatenAt, meal.eatenAtUtcOffsetSeconds),
          dishes: estimation === "settled" ? dishes.map(toSituationDish) : undefined,
        },
      ];

const hasNothingEaten = ({ estimation, dishes }: Pick<MealContents, "estimation" | "dishes">) =>
  estimation === "settled" && dishes.length === 0;
