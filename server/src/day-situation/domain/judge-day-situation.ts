import { addDays } from "../../domain/add-days";
import { countDaysBetween } from "../../domain/count-days-between";
import { compareEatenOrder } from "../../meal/domain/compare-eaten-order";
import {
  computeMealSlot,
  findPassedMainSlots,
  mainMealSlots,
  type MealSlot,
} from "../../meal/domain/meal-slot";
import type { DaySituation, RecentDay, SituationMeal } from "./day-situation";
import type { DaySituationSource } from "./day-situation-source";
import { judgeUpcomingMeals } from "./judge-upcoming-meals";
import { roundMealNutrition, roundNutrition, sumMealNutrition } from "./sum-meal-nutrition";

export const judgeDaySituation = ({
  calendarDay,
  localTime,
  meals,
  dailyGuide,
  pastDailyGuides,
}: DaySituationSource): DaySituation => {
  const situationMeals = meals.toSorted(compareEatenOrder).map((meal) => ({
    id: meal.id,
    eatenAt: meal.eatenAt,
    sentAt: meal.sentAt,
    daysAgo: countDaysBetween(meal.calendarDay, calendarDay),
    slot: computeMealSlot(meal.localTime),
    dishes: meal.dishes,
  }));
  const mealsToday = situationMeals.filter(({ daysAgo }) => daysAgo === 0);
  const pastMealsNewestFirst = situationMeals
    .filter(({ daysAgo }) => daysAgo > 0)
    .map(({ daysAgo, slot, dishes }) => ({ daysAgo, slot, dishes }))
    .toReversed();
  const isRecorded = (mainSlot: MealSlot): boolean =>
    mealsToday.some(({ slot }) => slot === mainSlot);
  const unrecordedSlots = findPassedMainSlots(localTime).filter((slot) => !isRecorded(slot));
  const currentSlot = computeMealSlot(localTime);
  const dayTotal = sumMealNutrition(mealsToday);
  const guide = dailyGuide === undefined ? undefined : roundNutrition(dailyGuide);
  return {
    mealsToday: mealsToday.map((meal) => ({
      ...roundMealNutrition(meal),
      total: sumMealNutrition([meal]),
    })),
    recentDaysNewestFirst: groupRecentDays(pastMealsNewestFirst).map((day) => {
      const dayGuide = pastDailyGuides.get(addDays(calendarDay, -day.daysAgo));
      return { ...day, guide: dayGuide === undefined ? guide : roundNutrition(dayGuide) };
    }),
    unrecordedSlots,
    dayTotal,
    guide,
    upcoming: judgeUpcomingMeals({
      slots: mainMealSlots
        .filter(
          ({ slot, startsAt }) =>
            startsAt > localTime || (slot === currentSlot && !isRecorded(slot)),
        )
        .map(({ slot }) => slot),
      hasUnrecordedSlots: unrecordedSlots.length > 0,
      mealsToday,
      pastMealsNewestFirst,
      dayTotal,
      guide,
    }),
  };
};

const recentDays = 7;

const groupRecentDays = (
  pastMealsNewestFirst: readonly SituationMeal[],
): Omit<RecentDay, "guide">[] =>
  [
    ...Map.groupBy(
      pastMealsNewestFirst.filter(({ daysAgo }) => daysAgo <= recentDays),
      ({ daysAgo }) => daysAgo,
    ),
  ].map(([daysAgo, meals]) => ({
    daysAgo,
    meals: meals.toReversed().map(roundMealNutrition),
    unrecordedSlots: mainMealSlots
      .map(({ slot }) => slot)
      .filter((mainSlot) => !meals.some(({ slot }) => slot === mainSlot)),
    total: sumMealNutrition(meals),
  }));
