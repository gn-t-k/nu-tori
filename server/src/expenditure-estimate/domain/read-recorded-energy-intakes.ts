import { match } from "ts-pattern";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { keepsOnlyAddedIngredients } from "../../dish-estimation-status/domain/keeps-only-added-ingredients";
import type { DishEstimationStatus } from "../../dish-estimation-status/domain/dish-estimation-status";
import { readDishEstimationStatus } from "../../dish-estimation-status/domain/read-dish-estimation-status";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import { computeMealSlot } from "../../meal/domain/meal-slot";
import type { RecordedEnergyIntake } from "./recorded-energy-intake";
import { isAwaitingMealEstimation } from "../../meal-estimation-status/domain/meal-estimation-status";

type RecordedEnergyIntakeStores = Pick<
  RecordKindStores,
  "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
>;

export const readRecordedEnergyIntakes = (
  stores: RecordedEnergyIntakeStores,
  since: Date,
): RecordedEnergyIntake[] => {
  const intakeOfDays = new Map<string, RecordedEnergyIntake>();
  const daysWithUnknownEnergy = new Set<string>();
  const mealsWithDishIds = stores.meal
    .findIdsSentOrEatenSince(since)
    .map((mealId) => ({ mealId, dishIds: stores.dish.findIdsOfMeal(mealId) }));
  const ingredientsOfDishes = stores.ingredient.findCurrentOfDishes(
    mealsWithDishIds.flatMap(({ dishIds }) => dishIds),
  );
  for (const { mealId, dishIds } of mealsWithDishIds) {
    const meal = stores.meal.find(mealId);
    if (meal === undefined) {
      continue;
    }
    const calendarDay = computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds);
    const energy = readMealEnergy(
      stores,
      mealId,
      dishIds.map((dishId) => ({ dishId, ingredients: ingredientsOfDishes.get(dishId) ?? [] })),
    );
    if (energy.type === "exactly") {
      const intake = intakeOfDays.get(calendarDay) ?? { calendarDay, kcal: 0, kcalOfMainSlots: {} };
      const slot = computeMealSlot(
        formatLocalDateTime(meal.eatenAt, meal.eatenAtUtcOffsetSeconds).slice("YYYY-MM-DDT".length),
      );
      intakeOfDays.set(calendarDay, {
        calendarDay,
        kcal: intake.kcal + energy.value,
        kcalOfMainSlots:
          slot === "間食"
            ? intake.kcalOfMainSlots
            : {
                ...intake.kcalOfMainSlots,
                [slot]: (intake.kcalOfMainSlots[slot] ?? 0) + energy.value,
              },
      });
    } else {
      daysWithUnknownEnergy.add(calendarDay);
    }
  }
  return [...intakeOfDays.values()].filter(
    ({ calendarDay }) => !daysWithUnknownEnergy.has(calendarDay),
  );
};

const readMealEnergy = (
  stores: RecordedEnergyIntakeStores,
  mealId: RecordId,
  dishesOfMeal: readonly { dishId: RecordId; ingredients: readonly Ingredient[] }[],
): NutrientAmount => {
  const status = computeMealEstimationStatus(stores.mealEstimationStatus, mealId);
  const dishes = dishesOfMeal.map(({ dishId, ingredients }) => ({
    status: readDishEstimationStatus(stores.dishEstimationStatus, dishId),
    ingredients,
  }));
  if (
    isAwaitingMealEstimation(status) ||
    (status === "failed" && dishes.length === 0) ||
    dishes.some(
      ({ status: dishStatus, ingredients }) =>
        isDishEnergyUnknown(dishStatus) ||
        keepsOnlyAddedIngredients(dishStatus, ingredients.length),
    )
  ) {
    return { type: "unknown" };
  }
  return computeNutrientTotal(
    dishes.flatMap(({ ingredients }) => ingredients),
    "energy_kcal",
  );
};

const isDishEnergyUnknown = (status: DishEstimationStatus | undefined): boolean =>
  match(status?.status)
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", "failed", () => true)
    .with("estimated", "no_dishes", undefined, () => false)
    .exhaustive();
