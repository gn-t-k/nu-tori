import { match } from "ts-pattern";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import { isAwaitingMealEstimation } from "../../meal-estimation-status/domain/meal-estimation-status";

type RecordedEnergyIntakeStores = Pick<
  RecordKindStores,
  "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
>;

export const readRecordedEnergyIntakes = (
  stores: RecordedEnergyIntakeStores,
  since: Date,
): { calendarDay: string; kcal: number }[] => {
  const kcalOfDays = new Map<string, number>();
  const daysWithUnknownEnergy = new Set<string>();
  for (const mealId of stores.meal.findIdsSentOrEatenSince(since)) {
    const meal = stores.meal.find(mealId);
    if (meal === undefined) {
      continue;
    }
    const calendarDay = computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds);
    const energy = readMealEnergy(stores, mealId);
    if (energy.type === "exactly") {
      kcalOfDays.set(calendarDay, (kcalOfDays.get(calendarDay) ?? 0) + energy.value);
    } else {
      daysWithUnknownEnergy.add(calendarDay);
    }
  }
  return [...kcalOfDays]
    .filter(([calendarDay]) => !daysWithUnknownEnergy.has(calendarDay))
    .map(([calendarDay, kcal]) => ({ calendarDay, kcal }));
};

const readMealEnergy = (stores: RecordedEnergyIntakeStores, mealId: RecordId): NutrientAmount => {
  const status = computeMealEstimationStatus(stores.mealEstimationStatus, mealId);
  const dishes = stores.dish.findIdsOfMeal(mealId).map((dishId) => ({
    dishId,
    ingredients: stores.ingredient.findCurrentIdsOfDish(dishId).flatMap((ingredientId) => {
      const ingredient = stores.ingredient.find(ingredientId);
      return ingredient === undefined ? [] : [ingredient];
    }),
  }));
  if (
    isAwaitingMealEstimation(status) ||
    (status === "failed" && dishes.length === 0) ||
    dishes.some((dish) => isDishEnergyUnknown(stores, dish))
  ) {
    return { type: "unknown" };
  }
  return computeNutrientTotal(
    dishes.flatMap(({ ingredients }) => ingredients),
    "energy_kcal",
  );
};

const isDishEnergyUnknown = (
  stores: RecordedEnergyIntakeStores,
  { dishId, ingredients }: { dishId: RecordId; ingredients: readonly Ingredient[] },
): boolean =>
  match(computeEstimationStatus(stores.dishEstimationStatus.findSchedulesOfDish(dishId)))
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", () => true)
    .with("failed", () => ingredients.length === 0)
    .with("estimated", "no_dishes", undefined, () => false)
    .exhaustive();
