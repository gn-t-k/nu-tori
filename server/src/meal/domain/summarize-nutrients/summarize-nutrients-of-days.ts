import { computeNutrientTotal } from "../../../ingredient/domain/compute-nutrient-total";
import type { NutrientAmount } from "../../../ingredient/domain/nutrient-amount";
import { computeMealsNutrientTotal } from "../compute-meals-nutrient-total";
import type { MealContents } from "../meal-contents";
import type { RecordedDay } from "../read-days-to-average";
import type { SummarizedNutrientName } from "./summarized-nutrient-names";

export type NutrientSummary = {
  recordedDayCount: number;
  averagedDayCount: number;
  nutrients: readonly {
    name: SummarizedNutrientName;
    averagePerDay: NutrientAmount | undefined;
    recordedTotal: NutrientAmount;
    unknownEnergyShare: number;
    topDishes: readonly DishContribution[];
  }[];
};

type DishContribution = { dishName: string; timesEaten: number; amount: NutrientAmount };

export const summarizeNutrientsOfDays = (
  recordedDays: readonly RecordedDay[],
  daysToAverage: readonly RecordedDay[],
  names: readonly SummarizedNutrientName[],
): NutrientSummary => {
  const recordedMeals = recordedDays.flatMap(({ meals }) => meals);
  const averagedMeals = daysToAverage.flatMap(({ meals }) => meals);
  return {
    recordedDayCount: recordedDays.length,
    averagedDayCount: daysToAverage.length,
    nutrients: [...new Set(names)].map((name) => ({
      name,
      averagePerDay:
        daysToAverage.length === 0
          ? undefined
          : divideAmount(computeMealsNutrientTotal(averagedMeals, name), daysToAverage.length),
      recordedTotal: computeMealsNutrientTotal(recordedMeals, name),
      unknownEnergyShare: computeUnknownEnergyShare(
        daysToAverage.length === 0 ? recordedMeals : averagedMeals,
        name,
      ),
      topDishes: listTopDishes(recordedMeals, name),
    })),
  };
};

const divideAmount = (amount: NutrientAmount, divisor: number): NutrientAmount =>
  amount.type === "unknown" ? amount : { ...amount, value: amount.value / divisor };

const computeUnknownEnergyShare = (
  meals: readonly MealContents[],
  name: SummarizedNutrientName,
): number => {
  const ingredients = meals.flatMap(({ dishes }) => dishes.flatMap((dish) => dish.ingredients));
  const totalKcal = readKnownAmount(computeNutrientTotal(ingredients, "energy_kcal"));
  const unknownKcal = readKnownAmount(
    computeNutrientTotal(
      ingredients.filter(({ nutrients }) => nutrients[name] === undefined),
      "energy_kcal",
    ),
  );
  return totalKcal === 0 ? 0 : unknownKcal / totalKcal;
};

const readKnownAmount = (amount: NutrientAmount): number =>
  amount.type === "unknown" ? 0 : amount.value;

const listTopDishes = (
  meals: readonly MealContents[],
  name: SummarizedNutrientName,
): DishContribution[] =>
  [
    ...Map.groupBy(
      meals.flatMap(({ dishes }) => dishes),
      ({ dish }) => dish.name,
    ),
  ]
    .map(([dishName, dishes]) => ({
      dishName,
      timesEaten: dishes.length,
      amount: computeNutrientTotal(
        dishes.flatMap(({ ingredients }) => ingredients),
        name,
      ),
    }))
    .filter(({ amount }) => readKnownAmount(amount) > 0)
    .toSorted((a, b) => readKnownAmount(b.amount) - readKnownAmount(a.amount))
    .slice(0, maximumTopDishes);

const maximumTopDishes = 3;
