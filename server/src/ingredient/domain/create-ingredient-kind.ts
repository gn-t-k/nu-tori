import { match } from "ts-pattern";
import { closeMealCorrectionUndo } from "../../ai-utterance/domain/close-meal-correction-undo";
import type { CorrectedDishSnapshotStore } from "../../ai-utterance/domain/corrected-dish-snapshot-store";
import type { RecordId } from "../../domain/record-id";
import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import { isAcceptableLabel } from "../../domain/is-acceptable-label";
import { isSameIdSet } from "../../domain/is-same-id-set";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { watchCurrentRecords } from "../../domain/watch-current-records";
import type { RejectionReason } from "../../domain/rejection-reason";
import type { AppliedWriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { computeReestimatedDishEditedEvents } from "../../dish/domain/compute-reestimated-dish-edited-events";
import { dishAwaitsEstimation } from "../../dish/domain/dish-awaits-estimation";
import type { Dish } from "../../dish/domain/dish";
import type { DishStore } from "../../dish/domain/dish-store";
import { createDishEstimationStatusKind } from "../../dish-estimation-status/domain/create-dish-estimation-status-kind";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { Ingredient } from "./ingredient";
import type { IngredientStore } from "./ingredient-store";
import { type IngredientWrite, ingredientWriteTypes } from "./ingredient-write";

export const createIngredientKind = (
  stores: IngredientKindStores,
  receivedAt: Date,
): RecordKind<"ingredient", IngredientWrite, Ingredient, AddedRecordType | "ingredient"> => ({
  name: "ingredient",
  writes: {
    isWrite: (write): write is IngredientWrite => ingredientWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "update_ingredient" }, ({ ingredientId, quantity }) =>
          decideUpdate(stores, ingredientId, quantity, receivedAt),
        )
        .with({ type: "delete_ingredient" }, ({ ingredientId }) =>
          decideDelete(stores, ingredientId, receivedAt),
        )
        .with({ type: "enter_ingredient" }, (enter) => decideEnter(stores, enter, receivedAt))
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (ingredientId) => readStoredRecord(stores.ingredient, ingredientId),
  findValues: stores.ingredient.findMany,
});

type AddedRecordType = "ai_utterance" | "dish" | "dish_estimation_status";

type IngredientKindStores = {
  correctedDishSnapshot: CorrectedDishSnapshotStore;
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
  const dish = findDish(stores, current.dishId);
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
    commit: (receiptId, addChange) => {
      closeMealCorrectionUndo(stores, { type: "dish", dishId: current.dishId }, addChange);
      store.insertQuantityCorrection(receiptId, quantity);
    },
  };
};

const decideDelete = (
  stores: IngredientKindStores,
  ingredientId: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const store = stores.ingredient;
  if (store.hasDeletion(ingredientId)) {
    return { result: "ignored_tombstone", writeKind: "delete", recordId: ingredientId };
  }
  const current = store.find(ingredientId);
  if (current === undefined) {
    return {
      result: "ignored_tombstone",
      writeKind: "delete",
      recordId: ingredientId,
      commit: (receiptId) => {
        store.insertDeletions([ingredientId], receiptId);
      },
    };
  }
  const dish = findDish(stores, current.dishId);
  if (dishAwaitsEstimation(stores, dish)) {
    return rejectWrite("delete", ingredientId, "awaiting_estimation");
  }
  if (store.findCurrentIdsOfDish(dish.id).length === 1) {
    return rejectWrite("delete", ingredientId, "last_ingredient");
  }
  return {
    result: "applied",
    writeKind: "delete",
    recordId: ingredientId,
    addedChanges: [{ recordType: "dish", recordId: dish.id }],
    usageEvents: computeReestimatedDishEditedEvents(stores.dish, dish.id, "corrected", receivedAt),
    commit: (receiptId, addChange) => {
      changeIngredientsOfDish(stores, dish, { receiptId, addChange }, () => {
        deleteIngredients(store, [ingredientId], receiptId);
      });
    },
  };
};

const decideEnter = (
  stores: IngredientKindStores,
  enter: Extract<IngredientWrite, { type: "enter_ingredient" }>,
  receivedAt: Date,
): WriteDecision<AddedRecordType | "ingredient"> => {
  const { ingredientId, dishId, name, quantity, unit, positionInDish, replacedIngredientIds } =
    enter;
  const store = stores.ingredient;
  if (store.find(ingredientId) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: ingredientId };
  }
  if (store.hasDeletion(ingredientId)) {
    return { result: "ignored_tombstone", writeKind: "create", recordId: ingredientId };
  }
  if (stores.dish.hasDeletion(dishId)) {
    return {
      result: "ignored_tombstone",
      writeKind: "create",
      recordId: ingredientId,
      commit: (receiptId) => {
        store.insertDeletions([ingredientId], receiptId);
      },
    };
  }
  const dish = stores.dish.find(dishId);
  if (dish === undefined) {
    return rejectWrite("create", ingredientId, "record_not_found");
  }
  const currentIds = store.findCurrentIdsOfDish(dishId);
  const reject = (reason: RejectionReason): WriteDecision<AddedRecordType | "ingredient"> => ({
    ...rejectWrite("create", ingredientId, reason),
    redeliveredChanges: replacedIngredientIds
      .filter((id) => currentIds.includes(id))
      .map((recordId) => ({ recordType: "ingredient" as const, recordId })),
  });
  if (replacedIngredientIds.length > 0 && !isSameIdSet(replacedIngredientIds, currentIds)) {
    return reject("ingredients_replaced");
  }
  if (dishAwaitsEstimation(stores, dish)) {
    return reject("awaiting_estimation");
  }
  if (!isAcceptableEntry(enter)) {
    return reject("out_of_range");
  }
  return {
    result: "applied",
    writeKind: "create",
    recordId: ingredientId,
    addedChanges: [
      { recordType: "dish", recordId: dishId },
      ...replacedIngredientIds.map((recordId) => ({
        recordType: "ingredient" as const,
        recordId,
      })),
    ],
    usageEvents: computeReestimatedDishEditedEvents(stores.dish, dishId, "corrected", receivedAt),
    commit: (receiptId, addChange) => {
      changeIngredientsOfDish(stores, dish, { receiptId, addChange }, () => {
        deleteIngredients(store, replacedIngredientIds, receiptId);
        store.insertAdded({
          id: ingredientId,
          dishId,
          name,
          quantity,
          quantitySource: "corrected",
          unit,
          edibleGramsPerUnit: 1,
          positionInDish,
          nutrientSource: { type: "entered", basisGrams: quantity },
          nutrients: enter.nutrients,
        });
      });
    },
  };
};

const isAcceptableEntry = ({
  name,
  quantity,
  unit,
  nutrients,
}: Extract<IngredientWrite, { type: "enter_ingredient" }>): boolean =>
  isAcceptableLabel("ingredientNameTrimmedLength", name) &&
  isAcceptableLabel("ingredientUnitTrimmedLength", unit) &&
  isWithinAcceptedRange("ingredientQuantity", quantity) &&
  Object.keys(nutrients).length > 0 &&
  Object.entries(nutrients).every(
    ([nutrient, amount]) =>
      isNutrientName(nutrient) && isWithinAcceptedRange("enteredNutrientAmount", amount),
  );

const changeIngredientsOfDish = (
  stores: IngredientKindStores,
  before: Dish,
  {
    receiptId,
    addChange,
  }: {
    receiptId: AppliedWriteReceiptId;
    addChange: (change: RecordChangeTarget<AddedRecordType>) => void;
  },
  change: () => void,
): void => {
  closeMealCorrectionUndo(stores, { type: "dish", dishId: before.id }, addChange);
  const statuses = watchCurrentRecords(addChange);
  statuses.watch(
    createDishEstimationStatusKind(stores.dish, stores.dishEstimationStatus),
    before.id,
  );
  change();
  stores.dish.insertIngredientEdit(receiptId, {
    dishId: before.id,
    versionIncrement: Math.max(0, before.version + 1 - findDish(stores, before.id).version),
  });
  statuses.addChanges();
};

const deleteIngredients = (
  store: IngredientStore,
  ids: readonly RecordId[],
  receiptId: AppliedWriteReceiptId,
): void => {
  store.insertDeletions(ids, receiptId);
  store.removeCorrections(ids);
  store.remove(ids);
};

const findDish = (stores: IngredientKindStores, dishId: RecordId): Dish => {
  const dish = stores.dish.find(dishId);
  if (dish === undefined) {
    throw new Error(`材料の料理が無い: ${dishId}`);
  }
  return dish;
};
