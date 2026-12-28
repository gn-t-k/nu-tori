import { match } from "ts-pattern";
import { dishAwaitsReestimation } from "../../dish-estimation-status/domain/dish-awaits-reestimation";
import { hasFailedDishEstimation } from "../../dish-estimation-status/domain/has-failed-dish-estimation";
import { keepsOnlyAddedIngredients } from "../../dish-estimation-status/domain/keeps-only-added-ingredients";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import type { MealEstimationStatus } from "../../meal-estimation-status/domain/meal-estimation-status";
import type { MealContents, MealEstimationProgress } from "./meal-contents";

export const readMealContents = (
  stores: Pick<
    RecordKindStores,
    "meal" | "mealEstimationStatus" | "dish" | "dishEstimationStatus" | "ingredient"
  >,
  mealId: RecordId,
): MealContents | undefined => {
  const meal = stores.meal.find(mealId);
  if (meal === undefined) {
    return undefined;
  }
  const dishIds = stores.dish.findIdsOfMeal(mealId);
  const dishes = dishIds
    .flatMap((dishId) => {
      const dish = stores.dish.find(dishId);
      return dish === undefined ? [] : [dish];
    })
    .toSorted((a, b) => a.positionInMeal - b.positionInMeal || a.id.localeCompare(b.id))
    .map((dish) => {
      const ingredients = stores.ingredient
        .findCurrentIdsOfDish(dish.id)
        .flatMap((ingredientId) => {
          const ingredient = stores.ingredient.find(ingredientId);
          return ingredient === undefined ? [] : [ingredient];
        })
        .toSorted((a, b) => a.positionInDish - b.positionInDish || a.id.localeCompare(b.id));
      return {
        dish,
        ingredients,
        keepsOnlyAddedIngredients: keepsOnlyAddedIngredients(
          stores.dishEstimationStatus,
          dish.id,
          ingredients.length,
        ),
        hasFailedEstimation: hasFailedDishEstimation(stores.dishEstimationStatus, dish.id),
      };
    });
  const awaitsDish = dishes.some(({ dish }) =>
    dishAwaitsReestimation(stores.dishEstimationStatus, dish.id),
  );
  return {
    meal,
    estimation: awaitsDish
      ? "awaiting"
      : toProgress(computeMealEstimationStatus(stores.mealEstimationStatus, mealId)),
    dishes,
  };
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
