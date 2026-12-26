import { generateRecordId } from "../../../../domain/record-id";
import type {
  MealFeedbackSource,
  MealFeedbackSourceContents,
  MealFeedbackSourceMeal,
} from "../../meal-feedback-source";

type SourceDish = MealFeedbackSourceContents["dishes"][number] & {
  protein: number;
  fat: number;
  carbohydrate: number;
};

const dish = (
  name: string,
  [energyKcal, protein, fat, carbohydrate]: readonly [number, number, number, number],
  ingredients: readonly (readonly [string, number])[] = [],
): SourceDish => ({
  name,
  energyKcal,
  protein,
  fat,
  carbohydrate,
  ingredients: ingredients.map(([ingredientName, kcal]) => ({
    name: ingredientName,
    energyKcal: kcal,
  })),
});

// 時刻は UTC の同じ数字で置く。日と時刻は calendarDay と localTime で決まり、eatenAt は順と、送るまでの時間にだけ使う
const meal = (
  calendarDay: string,
  localTime: string,
  dishes: readonly SourceDish[],
  { recordedAfterMinutes = 0 }: { recordedAfterMinutes?: number } = {},
): MealFeedbackSourceMeal => {
  const total = (key: "energyKcal" | "protein" | "fat" | "carbohydrate") =>
    dishes.reduce((sum, item) => sum + item[key], 0);
  return {
    ...unknownMeal(calendarDay, localTime, { recordedAfterMinutes }),
    contents: {
      nutrition: {
        energyKcal: total("energyKcal"),
        protein: total("protein"),
        fat: total("fat"),
        carbohydrate: total("carbohydrate"),
      },
      dishes,
    },
  };
};

const unknownMeal = (
  calendarDay: string,
  localTime: string,
  { recordedAfterMinutes = 0 }: { recordedAfterMinutes?: number } = {},
): MealFeedbackSourceMeal => {
  const eatenAt = new Date(`${calendarDay}T${localTime}:00Z`);
  return {
    id: generateRecordId(),
    eatenAt,
    sentAt: new Date(eatenAt.getTime() + recordedAfterMinutes * 60_000),
    calendarDay,
    localTime,
    contents: undefined,
  };
};

// 並びの最後の食事を、いま記録した食事にする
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
    ...overrides,
  };
};

export const buildMealFeedbackSource = { dish, meal, unknownMeal, source };
