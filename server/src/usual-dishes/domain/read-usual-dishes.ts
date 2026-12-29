import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import { readDishEstimationStatus } from "../../dish-estimation-status/domain/read-dish-estimation-status";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { MealStore } from "../../meal/domain/meal-store";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import { selectUsualDishes } from "./select-usual-dishes";
import type { UsualDishes } from "./usual-dishes";

export type UsualDishesReadStores = {
  meal: Pick<MealStore, "findLatestEatenAt" | "findEatenBetween">;
  mealEstimationStatus: MealEstimationStatusStore;
  dish: Pick<DishStore, "findIdsOfMeal" | "findNames">;
  dishEstimationStatus: DishEstimationStatusStore;
  ingredient: Pick<IngredientStore, "countCurrentOfDishes">;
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
  const mealsWithDishIds = meals.map((meal) => ({
    meal: {
      eatenAt: meal.eatenAt,
      sentAt: meal.sentAt,
      estimationStatus: computeMealEstimationStatus(stores.mealEstimationStatus, meal.id),
    },
    dishIds: stores.dish.findIdsOfMeal(meal.id),
  }));
  const readDishIds = mealsWithDishIds.flatMap((meal) => meal.dishIds);
  const names = stores.dish.findNames(readDishIds);
  const currentIngredientCounts = stores.ingredient.countCurrentOfDishes(readDishIds);
  const dishIds = selectUsualDishes(
    mealsWithDishIds.flatMap(({ meal, dishIds: dishIdsOfMeal }) =>
      dishIdsOfMeal.flatMap((dishId) => {
        const name = names.get(dishId);
        return name === undefined
          ? []
          : [
              {
                dishId,
                name,
                currentIngredientCount: currentIngredientCounts.get(dishId) ?? 0,
                estimationStatus: readDishEstimationStatus(stores.dishEstimationStatus, dishId)
                  ?.status,
                meal,
              },
            ];
      }),
    ),
  );
  return dishIds.length === 0 ? undefined : { dishIds };
};
