import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { computeReestimatedDishEditedEvents } from "../../dish/domain/compute-reestimated-dish-edited-events";
import { dishAwaitsEstimation } from "../../dish/domain/dish-awaits-estimation";
import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { Ingredient } from "./ingredient";
import type { IngredientStore } from "./ingredient-store";
import { type IngredientWrite, ingredientWriteTypes } from "./ingredient-write";

export const createIngredientKind = (
  stores: IngredientKindStores,
  receivedAt: Date,
): RecordKind<"ingredient", IngredientWrite, Ingredient, AddedRecordType> => ({
  name: "ingredient",
  writes: {
    isWrite: (write): write is IngredientWrite => ingredientWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "update_ingredient" }, ({ ingredientId, quantity }) =>
          decideUpdate(stores, ingredientId, quantity, receivedAt),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (ingredientId) => readStoredRecord(stores.ingredient, ingredientId),
});

type AddedRecordType = "dish";

type IngredientKindStores = {
  ingredient: IngredientStore;
  dish: DishStore;
  dishEstimationStatus: DishEstimationStatusStore;
  mealEstimationStatus: MealEstimationStatusStore;
};

const decideUpdate = (
  stores: IngredientKindStores,
  ingredientId: RecordId,
  quantity: number,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const store = stores.ingredient;
  const current = store.find(ingredientId);
  if (current === undefined) {
    return rejectWrite(
      "update",
      ingredientId,
      store.isReplaced(ingredientId) ? "ingredients_replaced" : "record_not_found",
    );
  }
  const dish = stores.dish.find(current.dishId);
  if (dish === undefined) {
    throw new Error(`材料の料理が無い: ${current.dishId}`);
  }
  if (dishAwaitsEstimation(stores, dish)) {
    return rejectWrite("update", ingredientId, "awaiting_estimation");
  }
  if (!isWithinAcceptedRange("ingredientQuantity", quantity)) {
    return rejectWrite("update", ingredientId, "out_of_range");
  }
  if (quantity === current.quantity) {
    return { result: "unchanged", writeKind: "update", recordId: ingredientId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId: ingredientId,
    addedChanges: [{ recordType: "dish", recordId: current.dishId }],
    usageEvents: [
      ...(current.quantitySource === "estimated"
        ? [
            {
              name: "estimated_quantity_corrected" as const,
              target: "ingredient" as const,
              mealInput: "photo" as const,
              ingredientNutrientSource: current.nutrientSource.type,
              ratio: quantity / current.quantity,
            },
          ]
        : []),
      ...computeReestimatedDishEditedEvents(stores.dish, current.dishId, "corrected", receivedAt),
    ],
    commit: (receiptId) => {
      store.insertQuantityCorrection(receiptId, quantity);
    },
  };
};
