import { match } from "ts-pattern";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { keepsOnlyAddedIngredients } from "../../dish-estimation-status/domain/keeps-only-added-ingredients";
import { readDishEstimationStatus } from "../../dish-estimation-status/domain/read-dish-estimation-status";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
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
  for (const mealId of stores.meal.findIdsSentOrEatenSince(since)) {
    const meal = stores.meal.find(mealId);
    if (meal === undefined) {
      continue;
    }
    const calendarDay = computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds);
    const energy = readMealEnergy(stores, mealId);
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
    dishes.some(
      ({ dishId, ingredients }) =>
        isDishEnergyUnknown(stores, dishId) ||
        keepsOnlyAddedIngredients(stores.dishEstimationStatus, dishId, ingredients.length),
    )
  ) {
    return { type: "unknown" };
  }
  return computeNutrientTotal(
    dishes.flatMap(({ ingredients }) => ingredients),
    "energy_kcal",
  );
};

const isDishEnergyUnknown = (stores: RecordedEnergyIntakeStores, dishId: RecordId): boolean =>
  match(readDishEstimationStatus(stores.dishEstimationStatus, dishId)?.status)
    .with("estimating", "deferred_to_next_day", "awaiting_subscription", "failed", () => true)
    .with("estimated", "no_dishes", undefined, () => false)
    .exhaustive();
