import { findDailyGuideForDay } from "../../daily-guide/domain/find-daily-guide-for-day";
import { addDays } from "../../domain/add-days";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { MealContents } from "../../meal/domain/meal-contents";
import { readMealContents } from "../../meal/domain/read-meal-contents";
import type { SituationDish } from "./day-situation";
import type { DaySituationSource, DaySituationSourceMeal } from "./day-situation-source";
import type { MainNutrition } from "./main-nutrition";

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
  return {
    calendarDay,
    localTime: formatLocalTime(at, utcOffsetSeconds),
    meals: stores.meal
      .findEatenBetween(
        new Date(
          now.getTime() - (pastDays + partialFirstDays + timeZoneMarginDays) * millisecondsPerDay,
        ),
        new Date(now.getTime() + millisecondsPerDay),
      )
      .flatMap(({ id }) => {
        const contents = readMealContents(stores, id);
        return contents === undefined ? [] : toSourceMeals(contents);
      })
      .filter((meal) => meal.calendarDay >= firstDay),
    dailyGuide: findDailyGuide(stores, calendarDay),
  };
};

const pastDays = 14;
const partialFirstDays = 1;
const timeZoneMarginDays = 1;

const formatLocalTime = (instant: Date, utcOffsetSeconds: number): string =>
  formatLocalDateTime(instant, utcOffsetSeconds).slice("YYYY-MM-DDT".length);

const findDailyGuide = (
  stores: Pick<RecordKindStores, "dailyGuide" | "goal">,
  calendarDay: string,
): MainNutrition | undefined => {
  const dailyGuide = findDailyGuideForDay(
    calendarDay,
    stores.goal.findAll().map((goal) => ({ ...goal, endedOn: goal.closure?.endedOn })),
    stores.dailyGuide.findAll(),
  )?.dailyGuide;
  return dailyGuide === undefined
    ? undefined
    : {
        energyKcal: dailyGuide.energyKcal,
        protein: dailyGuide.proteinG,
        fat: dailyGuide.fatG,
        carbohydrate: dailyGuide.carbohydrateG,
      };
};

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
          dishes: estimation === "settled" ? dishes.map(toSourceDish) : undefined,
        },
      ];

const hasNothingEaten = ({ estimation, dishes }: Pick<MealContents, "estimation" | "dishes">) =>
  estimation === "settled" && dishes.length === 0;

const toSourceDish = ({
  dish,
  ingredients,
  keepsOnlyAddedIngredients,
}: MealContents["dishes"][number]): SituationDish => ({
  name: dish.name,
  nutrition:
    ingredients.length === 0 || keepsOnlyAddedIngredients
      ? undefined
      : computeKnownNutrition(ingredients),
  ingredientNames: ingredients.map(({ name }) => name),
});

const computeKnownNutrition = (ingredients: readonly Ingredient[]): MainNutrition | undefined => {
  const energyKcal = computeKnownTotal(ingredients, "energy_kcal");
  const protein = computeKnownTotal(ingredients, "protein_g");
  const fat = computeKnownTotal(ingredients, "fat_g");
  const carbohydrate = computeKnownTotal(ingredients, "carbohydrate_g");
  return energyKcal === undefined ||
    protein === undefined ||
    fat === undefined ||
    carbohydrate === undefined
    ? undefined
    : { energyKcal, protein, fat, carbohydrate };
};

const computeKnownTotal = (
  ingredients: readonly Ingredient[],
  nutrient: Parameters<typeof computeNutrientTotal>[1],
): number | undefined => {
  const total = computeNutrientTotal(ingredients, nutrient);
  return total.type === "exactly" ? total.value : undefined;
};
