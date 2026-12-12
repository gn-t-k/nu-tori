import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import { computeEstimationStatus } from "../../estimation/domain/compute-estimation-status";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { MealStore } from "../../meal/domain/meal-store";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import { selectUsualDishes } from "./select-usual-dishes";
import type { UsualDishes } from "./usual-dishes";

export type UsualDishesReadStores = {
  meal: Pick<MealStore, "findLatestEatenAt" | "findEatenBetween">;
  mealEstimationStatus: MealEstimationStatusStore;
  dish: Pick<DishStore, "findIdsOfMeal" | "find">;
  dishEstimationStatus: DishEstimationStatusStore;
  ingredient: Pick<IngredientStore, "findCurrentIdsOfDish">;
};

// 表を持たず、読むたびに今の食事・料理・材料から出す。今の時刻を持たないので、いちばん新しい食事の時刻から 28 × 24 時間を範囲にする（#1254）
export const readUsualDishes = (stores: UsualDishesReadStores): UsualDishes | undefined => {
  const latestMealEatenAt = stores.meal.findLatestEatenAt();
  if (latestMealEatenAt === undefined) {
    return undefined;
  }
  const rangeMs = 28 * 24 * 60 * 60 * 1000;
  const meals = stores.meal.findEatenBetween(
    new Date(latestMealEatenAt.getTime() - rangeMs),
    latestMealEatenAt,
  );
  const dishIds = selectUsualDishes(
    meals.flatMap((meal) => {
      const mealWithStatus = {
        eatenAt: meal.eatenAt,
        sentAt: meal.sentAt,
        estimationStatus: computeMealEstimationStatus(
          stores.mealEstimationStatus.findSchedulesOfMeal(meal.id),
        ),
      };
      return stores.dish.findIdsOfMeal(meal.id).flatMap((dishId) => {
        const dish = stores.dish.find(dishId);
        return dish === undefined
          ? []
          : [
              {
                dishId,
                name: dish.name,
                currentIngredientCount: stores.ingredient.findCurrentIdsOfDish(dishId).length,
                estimationStatus: computeEstimationStatus(
                  stores.dishEstimationStatus.findSchedulesOfDish(dishId),
                ),
                meal: mealWithStatus,
              },
            ];
      });
    }),
  );
  return dishIds.length === 0 ? undefined : { dishIds };
};
