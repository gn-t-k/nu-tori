import { generateRecordId } from "../../../../domain/record-id";
import type {
  DaySituationSource,
  DaySituationSourceMeal,
  SituationDish,
} from "../../../../day-situation/domain";
import type { MealFeedbackSource } from "../../meal-feedback-source";

const dish = (
  name: string,
  [energyKcal, protein, fat, carbohydrate]: readonly [number, number, number, number],
  ingredientNames: readonly string[] = [],
): SituationDish => ({
  name,
  nutrition: { energyKcal, protein, fat, carbohydrate },
  ingredientNames,
});

const unknownDish = (name: string): SituationDish => ({
  name,
  nutrition: undefined,
  ingredientNames: [],
});

const meal = (
  calendarDay: string,
  localTime: string,
  dishes: readonly SituationDish[] | undefined,
  { recordedAfterMinutes = 0 }: { recordedAfterMinutes?: number } = {},
): DaySituationSourceMeal => {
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

export type MealFeedbackSourceOverrides = Partial<
  Omit<MealFeedbackSource, "day"> &
    Pick<DaySituationSource, "dailyGuide" | "pastDailyGuides" | "restResumesOn">
>;

const source = (
  meals: readonly DaySituationSourceMeal[],
  overrides: MealFeedbackSourceOverrides = {},
): MealFeedbackSource => {
  const current = meals.at(-1);
  if (current === undefined) {
    throw new Error("食事が1つも無い");
  }
  const { dailyGuide, pastDailyGuides, restResumesOn, ...others } = {
    dailyGuide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
    pastDailyGuides: new Map(),
    restResumesOn: undefined,
    ...overrides,
  };
  return {
    mealId: current.id,
    day: {
      calendarDay: current.calendarDay,
      localTime: current.localTime,
      meals,
      dailyGuide,
      pastDailyGuides,
      restResumesOn,
    },
    goalDirection: "lose",
    previousFeedbacks: [],
    callCountInLastDay: 0,
    personalNotes: [],
    ...others,
  };
};

export const buildMealFeedbackSource = { dish, unknownDish, meal, source };
