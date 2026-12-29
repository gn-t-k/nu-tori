import {
  judgeDaySituation,
  type SituationDish,
  type SituationMeal,
} from "../../../day-situation/domain";
import { countDaysBetween } from "../../../domain/count-days-between";
import type { MealFeedbackRequest, PastMeal, TodayMeal } from "../meal-feedback-request";
import type { MealFeedbackSource } from "../meal-feedback-source";
import { selectMealFeedbackPriority } from "./select-meal-feedback-priority";

export const decideMealFeedback = ({
  mealId,
  day,
  previousFeedbacks,
  callCountInLastDay,
  personalNotes,
}: MealFeedbackSource): MealFeedbackRequest | undefined => {
  const situation = judgeDaySituation(day);
  const meal = situation.mealsToday.at(-1);
  if (
    meal?.id !== mealId ||
    meal.dishes === undefined ||
    callCountInLastDay >= maximumDailyMealFeedbacks
  ) {
    return undefined;
  }
  const { mealsToday, pastMealsNewestFirst, unrecordedSlots, dayTotal, guide } = situation;
  const isRecordedLate = meal.sentAt.getTime() - meal.eatenAt.getTime() > lateRecordMilliseconds;
  return {
    meal: toTodayMeal(meal),
    earlierMealsToday: mealsToday.slice(0, -1).map(toTodayMeal),
    pastMeals: pastMealsNewestFirst
      .filter(({ daysAgo }) => daysAgo <= pastDaysToTell)
      .toReversed()
      .map(toPastMeal),
    unrecordedSlots,
    dayTotal,
    guide,
    upcoming: isRecordedLate ? undefined : situation.upcoming,
    personalNotes,
    recentBodiesNewestFirst: previousFeedbacks
      .slice(-maximumRecentBodies)
      .toReversed()
      .map(({ body }) => body),
    priority: selectMealFeedbackPriority({
      situation,
      meal,
      isRecordedLate,
      previousTopics: previousFeedbacks.map(({ topic, calendarDay }) => ({
        topic,
        daysAgo: countDaysBetween(calendarDay, day.calendarDay),
      })),
    }),
  };
};

const maximumDailyMealFeedbacks = 10;
const pastDaysToTell = 7;
const maximumRecentBodies = 10;
const maximumMainIngredients = 6;
const lateRecordMilliseconds = 4 * 60 * 60 * 1000;

const toTodayMeal = ({ slot, dishes }: SituationMeal): TodayMeal => ({
  slot,
  dishes: dishes?.map((dish) => ({
    ...toNamedDish(dish),
    nutrition: dish.nutrition,
  })),
});

const toPastMeal = ({ daysAgo, slot, dishes }: SituationMeal): PastMeal => ({
  daysAgo,
  slot,
  dishes: dishes?.map(toNamedDish),
});

const toNamedDish = ({ name, ingredientNames }: SituationDish) => ({
  name,
  mainIngredients: ingredientNames.slice(0, maximumMainIngredients),
});
