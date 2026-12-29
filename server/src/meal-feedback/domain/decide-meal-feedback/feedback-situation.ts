import { countDaysBetween } from "../../../domain/count-days-between";
import { compareEatenOrder } from "../compare-eaten-order";
import type { MainNutrition } from "../main-nutrition";
import type {
  MealFeedbackSource,
  MealFeedbackSourceDish,
  MealFeedbackSourceMeal,
  PreviousMealFeedback,
} from "../meal-feedback-source";
import { computeMealSlot, type MealSlot } from "../../../meal/domain/meal-slot";
import { roundNutrition, sumMealNutrition } from "./sum-meal-nutrition";

export type FeedbackSituation = {
  meal: FeedbackMeal;
  earlierMealsToday: readonly FeedbackMeal[];
  pastMealsNewestFirst: readonly FeedbackMeal[];
  dayTotal: MainNutrition | undefined;
  guide: MainNutrition | undefined;
  isRecordedLate: boolean;
  previousFeedbacks: readonly (PreviousMealFeedback & { daysAgo: number })[];
};

export type FeedbackMeal = {
  daysAgo: number;
  slot: MealSlot;
  dishes: readonly MealFeedbackSourceDish[] | undefined;
};

export const createFeedbackSituation = (
  source: MealFeedbackSource,
  current: MealFeedbackSourceMeal,
): FeedbackSituation => {
  const toFeedbackMeal = ({
    calendarDay,
    localTime,
    dishes,
  }: MealFeedbackSourceMeal): FeedbackMeal => ({
    daysAgo: countDaysBetween(calendarDay, current.calendarDay),
    slot: computeMealSlot(localTime),
    dishes,
  });
  const meal = toFeedbackMeal(current);
  const others = source.meals
    .filter(({ id }) => id !== current.id)
    .toSorted(compareEatenOrder)
    .map(toFeedbackMeal);
  const earlierMealsToday = others.filter(({ daysAgo }) => daysAgo === 0);
  return {
    meal,
    earlierMealsToday,
    pastMealsNewestFirst: others.filter(({ daysAgo }) => daysAgo > 0).toReversed(),
    dayTotal: sumMealNutrition([...earlierMealsToday, meal]),
    guide: source.dailyGuide === undefined ? undefined : roundNutrition(source.dailyGuide),
    isRecordedLate: current.sentAt.getTime() - current.eatenAt.getTime() > lateRecordMilliseconds,
    previousFeedbacks: source.previousFeedbacks.map((feedback) => ({
      ...feedback,
      daysAgo: countDaysBetween(feedback.calendarDay, current.calendarDay),
    })),
  };
};

const lateRecordMilliseconds = 4 * 60 * 60 * 1000;
