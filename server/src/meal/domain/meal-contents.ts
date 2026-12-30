import type { Dish } from "../../dish/domain/dish";
import type { Ingredient } from "../../ingredient/domain/ingredient";
import type { Meal } from "./meal";

export type MealContents = {
  meal: Meal;
  estimation: MealEstimationProgress;
  dishes: readonly {
    dish: Dish;
    ingredients: readonly Ingredient[];
    keepsOnlyAddedIngredients: boolean;
    hasFailedEstimation: boolean;
    hasFailedReestimation: boolean;
  }[];
};

export type MealEstimationProgress = "awaiting" | "failed" | "settled";
