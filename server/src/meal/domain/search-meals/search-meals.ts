import type { CalendarDayRange } from "../../../domain/calendar-day-range";
import type { MainNutrients } from "../../../ingredient/domain/main-nutrients";
import { compareEatenOrder } from "../compare-eaten-order";
import { computeEatenDay } from "../compute-eaten-day";
import { computeMealsNutrientTotal } from "../compute-meals-nutrient-total";
import { findMealsEatenOn } from "../find-meals-eaten-on";
import { formatEatenAt } from "../format-eaten-at";
import { listUnrepeatableDishNames } from "../list-unrepeatable-dish-names";
import type { MealContents, MealEstimationProgress } from "../meal-contents";
import { computeMealSlot, type MealSlot } from "../meal-slot";
import type { MealStore } from "../meal-store";
import { readMealsContents } from "../read-meal-contents";

export type MealSearchQuery = {
  days: CalendarDayRange;
  words: readonly string[];
  slots: readonly MealSlot[];
};

export type MealSearchResult = {
  matchedMealCount: number;
  matchedDayCount: number;
  recordedDayCount: number;
  mealWithoutDishesCount: number;
  newestMeals: readonly {
    eatenAt: string;
    estimation: MealEstimationProgress;
    dishNames: readonly string[];
    unrepeatableDishNames: readonly string[];
    nutrients: MainNutrients;
  }[];
};

export const searchMeals = (
  stores: Parameters<typeof readMealsContents>[0],
  { days, words, slots }: MealSearchQuery,
  sentBy: Date,
): MealSearchResult => {
  const recorded = findMealsEatenOn(stores.meal, days).filter(
    ({ sentAt }) => sentAt.getTime() <= sentBy.getTime(),
  );
  const inSlots = recorded.filter(
    (meal) =>
      slots.length === 0 ||
      slots.includes(computeMealSlot(formatEatenAt(meal).slice("YYYY-MM-DDT".length))),
  );
  const named =
    words.length === 0
      ? undefined
      : new Set([
          ...stores.dish.findMealIdsNamed(words),
          ...stores.ingredient.findMealIdsNamed(words),
        ]);
  const matched = inSlots.filter(({ id }) => named === undefined || named.has(id));
  return {
    matchedMealCount: matched.length,
    matchedDayCount: countDays(matched),
    recordedDayCount: countDays(recorded),
    mealWithoutDishesCount: inSlots.filter(({ id }) => stores.dish.findIdsOfMeal(id).length === 0)
      .length,
    newestMeals: readMealsContents(
      stores,
      matched
        .toSorted((a, b) => compareEatenOrder(b, a))
        .slice(0, maximumMeals)
        .map(({ id }) => id),
    ).map(toFoundMeal),
  };
};

const maximumMeals = 20;

type EatenMeal = ReturnType<MealStore["findEatenBetween"]>[number];

const countDays = (meals: readonly EatenMeal[]): number => new Set(meals.map(computeEatenDay)).size;

const toFoundMeal = (contents: MealContents): MealSearchResult["newestMeals"][number] => ({
  eatenAt: formatEatenAt(contents.meal),
  estimation: contents.estimation,
  dishNames: contents.dishes.map(({ dish }) => dish.name),
  unrepeatableDishNames: listUnrepeatableDishNames(contents),
  nutrients: {
    energyKcal: computeMealsNutrientTotal([contents], "energy_kcal"),
    proteinG: computeMealsNutrientTotal([contents], "protein_g"),
    fatG: computeMealsNutrientTotal([contents], "fat_g"),
    carbohydrateG: computeMealsNutrientTotal([contents], "carbohydrate_g"),
  },
});
