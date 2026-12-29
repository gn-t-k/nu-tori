import { compareEatenOrder } from "../compare-eaten-order";
import type { MealFeedbackRequest, PastMeal, TodayMeal } from "../meal-feedback-request";
import type { MealFeedbackSource, MealFeedbackSourceDish } from "../meal-feedback-source";
import { findPassedMainSlots, findUpcomingMainSlots } from "../../../meal/domain/meal-slot";
import { createFeedbackSituation, type FeedbackMeal } from "./feedback-situation";
import { judgeUpcomingAllowance } from "./judge-upcoming-allowance";
import { selectMealFeedbackPriority } from "./select-meal-feedback-priority";
import { selectUsualDishes } from "./select-usual-dishes";
import { roundNutrition } from "./sum-meal-nutrition";

export const decideMealFeedback = (source: MealFeedbackSource): MealFeedbackRequest | undefined => {
  const current = source.meals.find(({ id }) => id === source.mealId);
  if (
    current?.dishes === undefined ||
    source.callCountInLastDay >= maximumDailyMealFeedbacks ||
    source.meals.some(
      (meal) => meal.calendarDay === current.calendarDay && compareEatenOrder(meal, current) > 0,
    )
  ) {
    return undefined;
  }
  const situation = createFeedbackSituation(source, current);
  const { meal, earlierMealsToday, pastMealsNewestFirst, dayTotal, guide, isRecordedLate } =
    situation;
  const upcomingSlots = isRecordedLate ? undefined : findUpcomingMainSlots(current.localTime);
  const unrecordedSlots = findPassedMainSlots(current.localTime).filter(
    (passed) => !earlierMealsToday.some(({ slot }) => slot === passed),
  );
  const upcomingAllowance = judgeUpcomingAllowance({
    ...situation,
    upcomingSlots,
    unrecordedSlots,
  });
  return {
    meal: toTodayMeal(meal),
    earlierMealsToday: earlierMealsToday.map(toTodayMeal),
    unrecordedSlots,
    pastMeals: pastMealsNewestFirst
      .filter(({ daysAgo }) => daysAgo <= pastDaysToTell)
      .toReversed()
      .map(toPastMeal),
    dayTotal,
    guide,
    upcomingSlots,
    upcomingAllowance,
    usualDishes: selectUsualDishes({ ...situation, upcomingSlots, upcomingAllowance }),
    personalNotes: source.personalNotes,
    recentBodiesNewestFirst: source.previousFeedbacks
      .slice(-maximumRecentBodies)
      .toReversed()
      .map(({ body }) => body),
    priority: selectMealFeedbackPriority(situation),
  };
};

const maximumDailyMealFeedbacks = 10;
const pastDaysToTell = 7;
const maximumRecentBodies = 10;
const maximumMainIngredients = 6;

const toTodayMeal = ({ slot, dishes }: FeedbackMeal): TodayMeal => ({
  slot,
  dishes: dishes?.map((dish) => ({
    ...toNamedDish(dish),
    nutrition: dish.nutrition === undefined ? undefined : roundNutrition(dish.nutrition),
  })),
});

const toPastMeal = ({ daysAgo, slot, dishes }: FeedbackMeal): PastMeal => ({
  daysAgo,
  slot,
  dishes: dishes?.map(toNamedDish),
});

const toNamedDish = ({ name, ingredientNames }: MealFeedbackSourceDish) => ({
  name,
  mainIngredients: ingredientNames.slice(0, maximumMainIngredients),
});
