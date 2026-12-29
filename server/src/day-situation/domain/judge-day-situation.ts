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
import { roundNutrition, sumMealNutrition } from "./sum-meal-nutrition";

export const judgeDaySituation = ({
  calendarDay,
  localTime,
  meals,
  dailyGuide,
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
    recentDaysNewestFirst: groupRecentDays(pastMealsNewestFirst),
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

const groupRecentDays = (pastMealsNewestFirst: readonly SituationMeal[]): RecentDay[] =>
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

const roundMealNutrition = <TMeal extends SituationMeal>(meal: TMeal) => ({
  ...meal,
  dishes: meal.dishes?.map(({ nutrition, ...dish }) => ({
    ...dish,
    nutrition: nutrition === undefined ? undefined : roundNutrition(nutrition),
  })),
});
