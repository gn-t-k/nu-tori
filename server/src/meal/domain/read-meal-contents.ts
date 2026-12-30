import { match } from "ts-pattern";
import { dishAwaitsReestimation } from "../../dish-estimation-status/domain/dish-awaits-reestimation";
import { hasFailedDishEstimation } from "../../dish-estimation-status/domain/has-failed-dish-estimation";
import { keepsOnlyAddedIngredients } from "../../dish-estimation-status/domain/keeps-only-added-ingredients";
import { readDishEstimationStatus } from "../../dish-estimation-status/domain/read-dish-estimation-status";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import type { MealEstimationStatus } from "../../meal-estimation-status/domain/meal-estimation-status";
import type { MealContents, MealEstimationProgress } from "./meal-contents";

type MealContentsStores = Pick<
  RecordKindStores,
  "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
>;

export const readMealContents = (
  stores: MealContentsStores,
  mealId: RecordId,
): MealContents | undefined => readMealsContents(stores, [mealId])[0];

export const readMealsContents = (
  stores: MealContentsStores,
  mealIds: readonly RecordId[],
): MealContents[] => {
  const dishIds = mealIds.flatMap((mealId) => stores.dish.findIdsOfMeal(mealId));
  const ingredientsOfDishes = stores.ingredient.findCurrentOfDishes(dishIds);
  const dishesOfMeals = Map.groupBy(stores.dish.findMany(dishIds).values(), ({ mealId }) => mealId);
  return mealIds.flatMap((mealId) => {
    const meal = stores.meal.find(mealId);
    if (meal === undefined) {
      return [];
    }
    const dishes = (dishesOfMeals.get(mealId) ?? [])
      .toSorted((a, b) => a.positionInMeal - b.positionInMeal || a.id.localeCompare(b.id))
      .map((dish) => ({
        dish,
        status: readDishEstimationStatus(stores.dishEstimationStatus, dish.id),
        ingredients: (ingredientsOfDishes.get(dish.id) ?? []).toSorted(
          (a, b) => a.positionInDish - b.positionInDish || a.id.localeCompare(b.id),
        ),
      }));
    return [
      {
        meal,
        estimation: dishes.some(({ status }) => dishAwaitsReestimation(status))
          ? "awaiting"
          : toProgress(computeMealEstimationStatus(stores.mealEstimationStatus, mealId)),
        dishes: dishes.map(({ dish, status, ingredients }) => ({
          dish,
          ingredients,
          keepsOnlyAddedIngredients: keepsOnlyAddedIngredients(status, ingredients.length),
          hasFailedEstimation: hasFailedDishEstimation(status),
          hasFailedReestimation: status?.status === "failed",
        })),
      },
    ];
  });
};

const toProgress = (status: MealEstimationStatus): MealEstimationProgress =>
  match(status)
    .returnType<MealEstimationProgress>()
    .with(
      "awaiting_photos",
      "estimating",
      "deferred_to_next_day",
      "awaiting_subscription",
      () => "awaiting",
    )
    .with("failed", () => "failed")
    .with("estimated", "no_dishes", () => "settled")
    .exhaustive();
