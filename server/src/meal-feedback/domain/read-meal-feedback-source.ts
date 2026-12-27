import { findDailyGuideForDay } from "../../daily-guide/domain/find-daily-guide-for-day";
import { addDays } from "../../domain/add-days";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { Meal } from "../../meal/domain/meal";
import type { MealContents } from "../../meal/domain/meal-contents";
import { readMealContents } from "../../meal/domain/read-meal-contents";
import type { MainNutrition } from "./main-nutrition";
import type {
  MealFeedbackSource,
  MealFeedbackSourceContents,
  MealFeedbackSourceMeal,
} from "./meal-feedback-source";

const pastDays = 14;
const partialFirstDays = 1;
const timeZoneMarginDays = 1;

export const readMealFeedbackSource = (
  stores: Pick<
    RecordKindStores,
    | "dailyGuide"
    | "dish"
    | "dishEstimationStatus"
    | "goal"
    | "ingredient"
    | "meal"
    | "mealEstimationStatus"
    | "mealFeedback"
    | "personalNote"
  >,
  { id: mealId, eatenAt, eatenAtUtcOffsetSeconds }: Meal,
  now: Date,
): MealFeedbackSource => {
  const calendarDay = computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds);
  const firstDay = addDays(calendarDay, -pastDays);
  const from = new Date(
    now.getTime() - (pastDays + partialFirstDays + timeZoneMarginDays) * millisecondsPerDay,
  );
  return {
    mealId,
    meals: stores.meal
      .findEatenBetween(from, new Date(now.getTime() + millisecondsPerDay))
      .flatMap(({ id }) => {
        const contents = readMealContents(stores, id);
        return contents === undefined ? [] : toSourceMeals(contents);
      })
      .filter((meal) => meal.calendarDay >= firstDay),
    dailyGuide: findDailyGuide(stores, calendarDay),
    previousFeedbacks: stores.mealFeedback
      .findDecidedSince(from)
      .map(({ decidedAt, ...feedback }) => ({
        ...feedback,
        calendarDay: computeCalendarDay(decidedAt, eatenAtUtcOffsetSeconds),
      })),
    callCountInLastDay: stores.mealFeedback.countCallsAfter(
      new Date(now.getTime() - millisecondsPerDay),
    ),
    personalNotes: stores.personalNote.findAll().map(({ body }) => body),
  };
};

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

// 料理の無い食事は、食べ物の写っていない写真か、料理をみな消した食事なので、食べていないものとして外す
const toSourceMeals = ({ meal, estimation, dishes }: MealContents): MealFeedbackSourceMeal[] =>
  estimation === "settled" && dishes.length === 0
    ? []
    : [
        {
          id: meal.id,
          eatenAt: meal.eatenAt,
          sentAt: meal.sentAt,
          calendarDay: computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds),
          localTime: formatLocalDateTime(meal.eatenAt, meal.eatenAtUtcOffsetSeconds).slice(
            "YYYY-MM-DDT".length,
          ),
          contents: estimation === "settled" ? toSourceContents(dishes) : undefined,
        },
      ];

const toSourceContents = (
  dishes: MealContents["dishes"],
): MealFeedbackSourceContents | undefined => {
  const nutrition = computeKnownNutrition(dishes.flatMap(({ ingredients }) => ingredients));
  if (
    nutrition === undefined ||
    dishes.some(
      ({ ingredients, keepsOnlyAddedIngredients }) =>
        ingredients.length === 0 || keepsOnlyAddedIngredients,
    )
  ) {
    return undefined;
  }
  return {
    nutrition,
    dishes: dishes.map(({ dish, ingredients }) => ({
      name: dish.name,
      energyKcal: computeKnownTotal(ingredients, "energy_kcal") ?? 0,
      ingredients: ingredients.map((ingredient) => ({
        name: ingredient.name,
        energyKcal: computeKnownTotal([ingredient], "energy_kcal") ?? 0,
      })),
    })),
  };
};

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
