import { countDaysBetween } from "../../../domain/count-days-between";
import type { MainNutrition } from "../main-nutrition";
import type {
  MealFeedbackSource,
  MealFeedbackSourceContents,
  MealFeedbackSourceMeal,
  PreviousMealFeedback,
} from "../meal-feedback-source";
import { computeMealSlot, type MealSlot } from "./compute-meal-slot";

export type FeedbackSituation = {
  meal: FeedbackMeal;
  // どれも食べた順
  todayMeals: readonly FeedbackMeal[];
  pastMeals: readonly FeedbackMeal[];
  // 新しい順。朝・昼・夜の記録があり、値の分からない食事が無い日
  fullyRecordedPastDays: readonly RecordedDay[];
  // 目標が無いか、今日の食事に値の分からないものがあれば undefined
  dayBalance: { guide: MainNutrition; total: MainNutrition } | undefined;
  // 食べてから時間がたって記録した食事では、次の食事の話をしない
  isRecordedLate: boolean;
  previousFeedbacks: readonly (PreviousMealFeedback & { daysAgo: number })[];
};

export type FeedbackMeal = {
  daysAgo: number;
  slot: MealSlot;
  name: string;
  // 同じ料理の組み合わせなら同じ値
  dishKey: string;
  nutrition: MainNutrition;
  dishes: MealFeedbackSourceContents["dishes"];
};

export type RecordedDay = {
  daysAgo: number;
  meals: readonly FeedbackMeal[];
  total: MainNutrition;
};

export const createFeedbackSituation = (
  source: MealFeedbackSource,
  current: MealFeedbackSourceMeal,
): FeedbackSituation | undefined => {
  const daysAgoOf = (calendarDay: string) => countDaysBetween(calendarDay, current.calendarDay);
  const toFeedbackMeals = (meals: readonly MealFeedbackSourceMeal[]): FeedbackMeal[] =>
    meals.flatMap((meal) =>
      meal.contents === undefined
        ? []
        : [toFeedbackMeal(meal, meal.contents, daysAgoOf(meal.calendarDay))],
    );
  const [meal] = toFeedbackMeals([current]);
  if (meal === undefined) {
    return undefined;
  }
  const meals = source.meals.toSorted(compareEatenOrder);
  const today = meals.filter(({ calendarDay }) => calendarDay === current.calendarDay);
  const past = meals.filter(({ calendarDay }) => calendarDay < current.calendarDay);
  return {
    meal,
    todayMeals: toFeedbackMeals(today),
    pastMeals: toFeedbackMeals(past),
    fullyRecordedPastDays: [...Map.groupBy(past, ({ calendarDay }) => calendarDay).entries()]
      .toReversed()
      .flatMap(([calendarDay, dayMeals]) => {
        const recorded = toFeedbackMeals(dayMeals);
        return recorded.length === dayMeals.length && coversMainMeals(recorded)
          ? [{ daysAgo: daysAgoOf(calendarDay), meals: recorded, total: sumNutrition(dayMeals) }]
          : [];
      }),
    dayBalance:
      source.dailyGuide === undefined || today.some(({ contents }) => contents === undefined)
        ? undefined
        : { guide: roundNutrition(source.dailyGuide), total: sumNutrition(today) },
    isRecordedLate: current.sentAt.getTime() - current.eatenAt.getTime() > lateRecordMilliseconds,
    previousFeedbacks: source.previousFeedbacks.map((feedback) => ({
      ...feedback,
      daysAgo: daysAgoOf(feedback.calendarDay),
    })),
  };
};

export const compareEatenOrder = (a: MealFeedbackSourceMeal, b: MealFeedbackSourceMeal): number =>
  a.eatenAt.getTime() - b.eatenAt.getTime() ||
  a.sentAt.getTime() - b.sentAt.getTime() ||
  a.id.localeCompare(b.id);

const lateRecordMilliseconds = 4 * 60 * 60 * 1000;

const coversMainMeals = (meals: readonly FeedbackMeal[]): boolean =>
  (["朝", "昼", "夜"] as const).every((slot) => meals.some((meal) => meal.slot === slot));

const toFeedbackMeal = (
  { localTime }: MealFeedbackSourceMeal,
  { nutrition, dishes }: MealFeedbackSourceContents,
  daysAgo: number,
): FeedbackMeal => ({
  daysAgo,
  slot: computeMealSlot(localTime),
  name: composeMealName(dishes),
  dishKey: [...new Set(dishes.map(({ name }) => name))].toSorted().join("\n"),
  nutrition: roundNutrition(nutrition),
  dishes,
});

const composeMealName = (dishes: MealFeedbackSourceContents["dishes"]): string =>
  dishes.length <= 2
    ? dishes.map(({ name }) => name).join("と")
    : `${dishes
        .toSorted((a, b) => b.energyKcal - a.energyKcal)
        .slice(0, 2)
        .map(({ name }) => name)
        .join("と")}など`;

// アプリの1日の合計と同じ数になるよう、足してから丸める
const sumNutrition = (meals: readonly MealFeedbackSourceMeal[]): MainNutrition =>
  roundNutrition(
    meals.reduce<MainNutrition>(
      (sum, { contents }) =>
        contents === undefined
          ? sum
          : {
              energyKcal: sum.energyKcal + contents.nutrition.energyKcal,
              protein: sum.protein + contents.nutrition.protein,
              fat: sum.fat + contents.nutrition.fat,
              carbohydrate: sum.carbohydrate + contents.nutrition.carbohydrate,
            },
      { energyKcal: 0, protein: 0, fat: 0, carbohydrate: 0 },
    ),
  );

const roundNutrition = ({
  energyKcal,
  protein,
  fat,
  carbohydrate,
}: MainNutrition): MainNutrition => ({
  energyKcal: Math.round(energyKcal),
  protein: Math.round(protein),
  fat: Math.round(fat),
  carbohydrate: Math.round(carbohydrate),
});
