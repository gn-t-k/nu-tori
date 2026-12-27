import type { RecordId } from "../../domain/record-id";
import { isSameIdSet } from "../../domain/is-same-id-set";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { RejectionReason } from "../../domain/rejection-reason";
import type { WriteDecision } from "../../domain/sync-ledger/record-kind";
import { dishAwaitsEstimation } from "../../dish/domain/dish-awaits-estimation";
import type { DishCopy } from "../../dish/domain/dish";
import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { CopiedIngredient } from "../../ingredient/domain/ingredient";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import { computeMealReceivedEvent } from "./compute-meal-received-event";
import type { Meal } from "./meal";
import type { MealStore } from "./meal-store";
import type { MealWrite, UsualDishCopyRequest } from "./meal-write";

type CreateUsualDishMeal = Extract<MealWrite, { type: "create_usual_dish_meal" }>;

type AddedRecordType = "meal" | "meal_estimation_status" | "dish" | "ingredient";

export const decideCreateUsualDishMeal = (
  stores: {
    meal: MealStore;
    dish: DishStore;
    ingredient: IngredientStore;
    mealEstimationStatus: MealEstimationStatusStore;
    dishEstimationStatus: DishEstimationStatusStore;
  },
  { meal: newMeal, dishes }: CreateUsualDishMeal,
): WriteDecision<AddedRecordType> => {
  if (stores.meal.hasDeletion(newMeal.id)) {
    return { result: "ignored_tombstone", writeKind: "create", recordId: newMeal.id };
  }
  if (stores.meal.find(newMeal.id) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: newMeal.id };
  }
  const copyIds = {
    dishIds: dishes.map(({ dishId }) => dishId),
    ingredientIds: dishes.flatMap(({ ingredients }) =>
      ingredients.map(({ ingredientId }) => ingredientId),
    ),
  };
  if (!areUnusedIds(stores, copyIds)) {
    return {
      result: "rejected",
      writeKind: "create",
      recordId: newMeal.id,
      reason: "out_of_range",
      redeliveredChanges: [],
    };
  }
  // 端末は写しをキャッシュに当てているので、写しの ID に削除の印を残して届け直す（#1254）
  const reject = (reason: RejectionReason): WriteDecision<AddedRecordType> => ({
    result: "rejected",
    writeKind: "create",
    recordId: newMeal.id,
    reason,
    redeliveredChanges: [
      { recordType: "meal", recordId: newMeal.id },
      ...copyIds.dishIds.map((recordId) => ({ recordType: "dish" as const, recordId })),
      ...copyIds.ingredientIds.map((recordId) => ({ recordType: "ingredient" as const, recordId })),
    ],
    commit: (receiptId) => {
      stores.meal.insertDeletion(receiptId);
      stores.dish.insertDeletions(copyIds.dishIds, receiptId);
      stores.ingredient.insertDeletions(copyIds.ingredientIds, receiptId);
    },
  });
  if (
    !isWithinAcceptedRange("usualDishMealDishCount", dishes.length) ||
    !isWithinAcceptedRange("mealUtcOffsetSeconds", newMeal.eatenAtUtcOffsetSeconds)
  ) {
    return reject("out_of_range");
  }
  if (!isTimeZoneName(newMeal.sentTimeZone)) {
    return reject("invalid_time_zone");
  }
  const copied = dishes
    .map((request, positionInMeal) =>
      copyDish(stores, request, { mealId: newMeal.id, positionInMeal }),
    )
    .filter((copy) => copy !== undefined);
  if (copied.length !== dishes.length) {
    return reject("source_changed");
  }
  const meal: Meal = {
    ...newMeal,
    entryMethod: "usual_dish",
    photoIds: [],
    sentTextId: undefined,
  };
  return {
    result: "applied",
    writeKind: "create",
    recordId: meal.id,
    addedChanges: [
      { recordType: "meal_estimation_status", recordId: meal.id },
      ...copyIds.dishIds.map((recordId) => ({ recordType: "dish" as const, recordId })),
      ...copyIds.ingredientIds.map((recordId) => ({ recordType: "ingredient" as const, recordId })),
    ],
    usageEvents: [
      computeMealReceivedEvent(stores.meal, meal, {
        entryMethod: "usual_dish",
        dishCount: copied.length,
      }),
    ],
    commit: (receiptId) => {
      stores.meal.insert(meal);
      for (const { dish, ingredients } of copied) {
        stores.dish.insertCopy(receiptId, dish);
        for (const ingredient of ingredients) {
          stores.ingredient.insertCopy(ingredient);
        }
      }
    },
  };
};

const copyDish = (
  stores: {
    dish: DishStore;
    ingredient: IngredientStore;
    mealEstimationStatus: MealEstimationStatusStore;
    dishEstimationStatus: DishEstimationStatusStore;
  },
  { dishId, sourceDishId, ingredients }: UsualDishCopyRequest,
  placement: { mealId: RecordId; positionInMeal: number },
): { dish: DishCopy; ingredients: CopiedIngredient[] } | undefined => {
  const source = stores.dish.find(sourceDishId);
  if (source === undefined || dishAwaitsEstimation(stores, source)) {
    return undefined;
  }
  const currentIngredientIds = stores.ingredient.findCurrentIdsOfDish(sourceDishId);
  if (
    currentIngredientIds.length === 0 ||
    !isSameIdSet(
      ingredients.map(({ sourceIngredientId }) => sourceIngredientId),
      currentIngredientIds,
    )
  ) {
    return undefined;
  }
  const copiedIngredients = ingredients.map(({ ingredientId, sourceIngredientId }) => {
    const sourceIngredient = stores.ingredient.find(sourceIngredientId);
    if (sourceIngredient === undefined) {
      throw new Error(`料理の今の材料が読めない: ${sourceIngredientId}`);
    }
    const { addedByUser: _, ...copied } = sourceIngredient;
    return { ...copied, id: ingredientId, dishId, sourceIngredientId };
  });
  return {
    dish: {
      id: dishId,
      mealId: placement.mealId,
      name: source.name,
      positionInMeal: placement.positionInMeal,
      sourceDishId,
      quantity: source.quantity,
    },
    ingredients: copiedIngredients,
  };
};

const areUnusedIds = (
  stores: { dish: DishStore; ingredient: IngredientStore },
  { dishIds, ingredientIds }: { dishIds: readonly RecordId[]; ingredientIds: readonly RecordId[] },
): boolean =>
  new Set([...dishIds, ...ingredientIds]).size === dishIds.length + ingredientIds.length &&
  dishIds.every((id) => !stores.dish.exists(id) && !stores.dish.hasDeletion(id)) &&
  ingredientIds.every(
    (id) => stores.ingredient.find(id) === undefined && !stores.ingredient.hasDeletion(id),
  );
