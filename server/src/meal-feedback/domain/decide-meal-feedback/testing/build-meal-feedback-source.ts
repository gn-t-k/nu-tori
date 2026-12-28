import { generateRecordId } from "../../../../domain/record-id";
import type {
  MealFeedbackSource,
  MealFeedbackSourceDish,
  MealFeedbackSourceMeal,
} from "../../meal-feedback-source";

const dish = (
  name: string,
  [energyKcal, protein, fat, carbohydrate]: readonly [number, number, number, number],
  ingredientNames: readonly string[] = [],
): MealFeedbackSourceDish => ({
  name,
  nutrition: { energyKcal, protein, fat, carbohydrate },
  ingredientNames,
});

const unknownDish = (name: string): MealFeedbackSourceDish => ({
  name,
  nutrition: undefined,
  ingredientNames: [],
});

const meal = (
  calendarDay: string,
  localTime: string,
  dishes: readonly MealFeedbackSourceDish[] | undefined,
  { recordedAfterMinutes = 0 }: { recordedAfterMinutes?: number } = {},
): MealFeedbackSourceMeal => {
  const eatenAt = new Date(`${calendarDay}T${localTime}:00Z`);
  return {
    id: generateRecordId(),
    eatenAt,
    sentAt: new Date(eatenAt.getTime() + recordedAfterMinutes * 60_000),
    calendarDay,
    localTime,
    dishes,
  };
};

const source = (
  meals: readonly MealFeedbackSourceMeal[],
  overrides: Partial<MealFeedbackSource> = {},
): MealFeedbackSource => {
  const current = meals.at(-1);
  if (current === undefined) {
    throw new Error("食事が1つも無い");
  }
  return {
    mealId: current.id,
    meals,
    dailyGuide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
    previousFeedbacks: [],
    callCountInLastDay: 0,
    personalNotes: [],
    ...overrides,
  };
};

export const buildMealFeedbackSource = { dish, unknownDish, meal, source };
