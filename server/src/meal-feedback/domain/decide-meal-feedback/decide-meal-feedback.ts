import { judgeDaySituation, type SituationMeal } from "../../../day-situation/domain";
import { countDaysBetween } from "../../../domain/count-days-between";
import type { MealFeedbackRequest, TodayMeal } from "../meal-feedback-request";
import type { MealFeedbackSource } from "../meal-feedback-source";
import { countEnergyOverGuide } from "./count-energy-over-guide";

export const decideMealFeedback = ({
  mealId,
  day,
  goalDirection,
  previousFeedbacks,
  callCountInLastDay,
  personalNotes,
}: MealFeedbackSource): MealFeedbackRequest | undefined => {
  const situation = judgeDaySituation(day);
  const { mealsToday, recentDaysNewestFirst, unrecordedSlots, dayTotal, guide } = situation;
  const meal = mealsToday.at(-1);
  if (
    meal?.id !== mealId ||
    meal.dishes === undefined ||
    callCountInLastDay >= maximumDailyMealFeedbacks
  ) {
    return undefined;
  }
  const isRecordedLate = meal.sentAt.getTime() - meal.eatenAt.getTime() > lateRecordMilliseconds;
  return {
    goalDirection,
    restResumesOn: day.restResumesOn,
    meal: { ...toTodayMeal(meal), total: meal.total },
    earlierMealsToday: mealsToday.slice(0, -1).map(toTodayMeal),
    recentDaysNewestFirst,
    unrecordedSlots,
    dayTotal,
    guide,
    energyOverGuide: countEnergyOverGuide(situation),
    upcoming: isRecordedLate ? undefined : situation.upcoming,
    personalNotes,
    previousFeedbacksNewestFirst: previousFeedbacks
      .slice(-maximumPreviousFeedbacks)
      .toReversed()
      .map(({ calendarDay, body }) => ({
        daysAgo: Math.max(0, countDaysBetween(calendarDay, day.calendarDay)),
        body,
      })),
  };
};

const maximumDailyMealFeedbacks = 10;
const maximumPreviousFeedbacks = 10;
const maximumMainIngredients = 6;
const lateRecordMilliseconds = 4 * 60 * 60 * 1000;

const toTodayMeal = ({ slot, dishes }: SituationMeal): TodayMeal => ({
  slot,
  dishes: dishes?.map(({ name, nutrition, ingredientNames }) => ({
    name,
    nutrition,
    mainIngredients: ingredientNames.slice(0, maximumMainIngredients),
  })),
});
