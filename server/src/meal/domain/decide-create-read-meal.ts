import type { DishStore } from "../../dish/domain/dish-store";
import type { WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import { computeMealReceivedEvent } from "./compute-meal-received-event";
import type { Meal } from "./meal";
import type { MealStore } from "./meal-store";
import type { MealWrite } from "./meal-write";

export const decideCreateReadMeal = (
  stores: { meal: MealStore; dish: DishStore; ingredient: IngredientStore },
  { meal: newMeal, dishes }: Extract<MealWrite, { type: "create_read_meal" }>,
): WriteDecision<"meal_estimation_status" | "dish" | "ingredient"> => {
  if (stores.meal.hasDeletion(newMeal.id)) {
    return { result: "ignored_tombstone", writeKind: "create", recordId: newMeal.id };
  }
  if (stores.meal.find(newMeal.id) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: newMeal.id };
  }
  const meal: Meal = {
    ...newMeal,
    entryMethod: "read_by_plugin",
    photoIds: [],
    sentTextId: undefined,
  };
  return {
    result: "applied",
    writeKind: "create",
    recordId: meal.id,
    addedChanges: [
      { recordType: "meal_estimation_status", recordId: meal.id },
      ...dishes.map(({ dish }) => ({ recordType: "dish" as const, recordId: dish.id })),
      ...dishes.flatMap(({ ingredients }) =>
        ingredients.map(({ id }) => ({ recordType: "ingredient" as const, recordId: id })),
      ),
    ],
    usageEvents: [
      computeMealReceivedEvent(stores.meal, meal, {
        entryMethod: "read_by_plugin",
        dishCount: dishes.length,
      }),
    ],
    commit: () => {
      stores.meal.insert(meal);
      for (const { dish, ingredients } of dishes) {
        stores.dish.insertRead(dish);
        for (const ingredient of ingredients) {
          stores.ingredient.insertRead(ingredient);
        }
      }
    },
  };
};
