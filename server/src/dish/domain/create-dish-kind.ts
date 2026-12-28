import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { isAcceptableLabel } from "../../domain/is-acceptable-label";
import { isSameIdSet } from "../../domain/is-same-id-set";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { computeMealEstimationStatus } from "../../meal-estimation-status/domain/compute-meal-estimation-status";
import { mealAwaitsEstimation } from "../../meal-estimation-status/domain/meal-awaits-estimation";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { RejectionReason } from "../../domain/rejection-reason";
import { computeTargetDeletedEstimationEvents } from "../../estimation/domain/compute-target-deleted-estimation-events";
import type { SyncRequestContext } from "../../domain/sync-request-context";
import { scheduleDishEstimation } from "../../estimation/domain/schedule-dish-estimation";
import { computeReestimatedDishEditedEvents } from "./compute-reestimated-dish-edited-events";
import { dishAwaitsEstimation } from "./dish-awaits-estimation";
import { deleteDishes } from "./delete-dishes";
import type { IngredientNutrientSource } from "../../ingredient/domain/ingredient";
import type { Dish } from "./dish";
import { type DishQuantityCorrection, type DishWrite, dishWriteTypes } from "./dish-write";

export const createDishKind = (
  stores: DishKindStores,
  request: SyncRequestContext,
): RecordKind<"dish", DishWrite, Dish, AddedRecordType> => ({
  name: "dish",
  writes: {
    isWrite: (write): write is DishWrite => dishWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "create_dish" }, (create) => decideCreate(stores, create, request))
        .with({ type: "delete_dish" }, ({ dishId }) =>
          decideDelete(stores, dishId, request.receivedAt),
        )
        .with({ type: "update_dish" }, (update) => decideUpdate(stores, update, request))
        .with({ type: "estimate_dish_ingredient" }, (estimate) =>
          decideEstimateIngredient(stores, estimate, request),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (dishId) => readStoredRecord(stores.dish, dishId),
});

type AddedRecordType = "ingredient" | "dish_estimation_status" | "meal_estimation_status";

type DishKindStores = Pick<
  RecordKindStores,
  | "dish"
  | "dishEstimationStatus"
  | "ingredient"
  | "meal"
  | "mealEstimationStatus"
  | "estimationSchedule"
  | "estimation"
  | "writeEstimationEvents"
>;

const decideCreate = (
  stores: DishKindStores,
  { dishId, mealId, name, positionInMeal }: Extract<DishWrite, { type: "create_dish" }>,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  if (stores.dish.exists(dishId)) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: dishId };
  }
  if (stores.dish.hasDeletion(dishId)) {
    return { result: "ignored_tombstone", writeKind: "create", recordId: dishId };
  }
  if (stores.meal.hasDeletion(mealId)) {
    return {
      result: "ignored_tombstone",
      writeKind: "create",
      recordId: dishId,
      commit: (receiptId) => {
        stores.dish.insertDeletions([dishId], receiptId);
      },
    };
  }
  const meal = stores.meal.find(mealId);
  if (meal === undefined) {
    return rejectWrite("create", dishId, "record_not_found");
  }
  if (mealAwaitsEstimation(stores.mealEstimationStatus, mealId)) {
    return rejectWrite("create", dishId, "awaiting_estimation");
  }
  if (!isAcceptableLabel("dishNameTrimmedLength", name)) {
    return rejectWrite("create", dishId, "out_of_range");
  }
  return {
    result: "applied",
    writeKind: "create",
    recordId: dishId,
    addedChanges: [
      { recordType: "dish_estimation_status", recordId: dishId },
      ...findMealStatusChanges(stores, mealId),
    ],
    usageEvents: [],
    commit: (_receiptId, addChange) => {
      stores.dish.insert({ id: dishId, mealId, name, positionInMeal });
      scheduleEstimation(
        stores,
        { id: dishId, mealSentTimeZone: meal.sentTimeZone, addition: undefined },
        request,
        addChange,
      );
    },
  };
};

// 受け付けられないことが無い書き込み（docs/agents/sync.md）
const decideDelete = (
  stores: DishKindStores,
  dishId: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  if (stores.dish.hasDeletion(dishId)) {
    return { result: "ignored_tombstone", writeKind: "delete", recordId: dishId };
  }
  const dish = stores.dish.find(dishId);
  const ingredientIds = stores.ingredient.findIdsOfDish(dishId);
  const hasSchedule = stores.dishEstimationStatus.findSchedulesOfDish(dishId).length > 0;
  return {
    result: "applied",
    writeKind: "delete",
    recordId: dishId,
    addedChanges: [
      ...ingredientIds.map((recordId) => ({ recordType: "ingredient" as const, recordId })),
      ...(hasSchedule ? [{ recordType: "dish_estimation_status" as const, recordId: dishId }] : []),
      ...(dish === undefined ? [] : findMealStatusChanges(stores, dish.mealId)),
    ],
    usageEvents:
      dish === undefined
        ? []
        : [
            ...computeTargetDeletedEstimationEvents(
              stores,
              { type: "dish", dishId, mealId: dish.mealId },
              "dish_deleted",
              receivedAt,
            ),
            ...computeReestimatedDishEditedEvents(stores.dish, dishId, "deleted", receivedAt),
          ],
    commit: (receiptId) => {
      deleteDishes(stores, { dishIds: [dishId], ingredientIds }, receiptId);
    },
  };
};

// 推定できなかった食事をやり直せるかは、料理の有無で変わる
const findMealStatusChanges = (
  stores: DishKindStores,
  mealId: RecordId,
): RecordChangeTarget<"meal_estimation_status">[] =>
  computeMealEstimationStatus(stores.mealEstimationStatus, mealId) === "failed"
    ? [{ recordType: "meal_estimation_status", recordId: mealId }]
    : [];

const decideUpdate = (
  stores: DishKindStores,
  { dishId, name, quantity }: Extract<DishWrite, { type: "update_dish" }>,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  const current = stores.dish.find(dishId);
  if (current === undefined) {
    return rejectWrite("update", dishId, "record_not_found");
  }
  const proportionedIds = (quantity?.proportionedIngredients ?? []).map(
    ({ ingredientId }) => ingredientId,
  );
  const currentIngredientIds = stores.ingredient.findCurrentIdsOfDish(dishId);
  // 断るときは、比例させた材料のうち今もある材料の今の値を取りに行かせる（#1022）
  const reject = (reason: RejectionReason): WriteDecision<AddedRecordType> => ({
    ...rejectWrite("update", dishId, reason),
    redeliveredChanges: proportionedIds
      .filter((ingredientId) => currentIngredientIds.includes(ingredientId))
      .map((ingredientId) => ({ recordType: "ingredient" as const, recordId: ingredientId })),
  });
  if (quantity !== undefined && !isSameIdSet(proportionedIds, currentIngredientIds)) {
    return reject("ingredients_replaced");
  }
  if (dishAwaitsEstimation(stores, current)) {
    return reject("awaiting_estimation");
  }
  const renamed = name !== current.name;
  if (
    (renamed && !isAcceptableLabel("dishNameTrimmedLength", name)) ||
    (quantity !== undefined && !isAcceptableQuantity(current, quantity))
  ) {
    return reject("out_of_range");
  }
  const quantityCorrection =
    quantity !== undefined && quantity.value !== current.quantity?.value ? quantity : undefined;
  if (!renamed && quantityCorrection === undefined) {
    return { result: "unchanged", writeKind: "update", recordId: dishId };
  }
  const reestimates = renamed && hasIngredientsToReestimate(stores, currentIngredientIds);
  return {
    result: "applied",
    writeKind: "update",
    recordId: dishId,
    addedChanges: [
      ...(quantityCorrection?.proportionedIngredients ?? []).map(({ ingredientId }) => ({
        recordType: "ingredient" as const,
        recordId: ingredientId,
      })),
      ...(reestimates ? [{ recordType: "dish_estimation_status" as const, recordId: dishId }] : []),
    ],
    usageEvents: [
      ...(quantityCorrection !== undefined && current.quantity?.source === "estimated"
        ? [
            {
              name: "estimated_quantity_corrected" as const,
              target: "dish" as const,
              mealInput: "photo" as const,
              ratio: quantityCorrection.value / current.quantity.value,
            },
          ]
        : []),
      ...computeReestimatedDishEditedEvents(stores.dish, dishId, "corrected", request.receivedAt),
    ],
    commit: (receiptId, addChange) => {
      if (quantityCorrection !== undefined) {
        stores.dish.insertQuantityCorrection(receiptId, quantityCorrection);
      }
      if (renamed) {
        stores.dish.insertNameCorrection(receiptId, name);
      }
      if (reestimates) {
        scheduleEstimation(
          stores,
          {
            id: dishId,
            mealSentTimeZone: findSentTimeZone(stores, current.mealId),
            addition: undefined,
          },
          request,
          addChange,
        );
      }
    },
  };
};

const decideEstimateIngredient = (
  stores: DishKindStores,
  { dishId, name, amount }: Extract<DishWrite, { type: "estimate_dish_ingredient" }>,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  const dish = stores.dish.find(dishId);
  if (dish === undefined) {
    return rejectWrite("update", dishId, "record_not_found");
  }
  if (dishAwaitsEstimation(stores, dish)) {
    return rejectWrite("update", dishId, "awaiting_estimation");
  }
  if (
    !isAcceptableLabel("ingredientNameTrimmedLength", name) ||
    (amount !== undefined && !isAcceptableLabel("ingredientAmountTrimmedLength", amount))
  ) {
    return rejectWrite("update", dishId, "out_of_range");
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId: dishId,
    addedChanges: [{ recordType: "dish_estimation_status", recordId: dishId }],
    usageEvents: computeReestimatedDishEditedEvents(
      stores.dish,
      dishId,
      "corrected",
      request.receivedAt,
    ),
    commit: (_receiptId, addChange) => {
      scheduleEstimation(
        stores,
        {
          id: dishId,
          mealSentTimeZone: findSentTimeZone(stores, dish.mealId),
          addition: { name, amount },
        },
        request,
        addChange,
      );
    },
  };
};

const hasIngredientsToReestimate = (
  stores: DishKindStores,
  currentIngredientIds: readonly RecordId[],
): boolean =>
  currentIngredientIds.length === 0 ||
  currentIngredientIds
    .map((id) => stores.ingredient.find(id))
    .filter((ingredient) => ingredient !== undefined)
    .some(
      ({ addedByUser, nutrientSource }) => !addedByUser && !isNutrientSourceFixed(nutrientSource),
    );

const isNutrientSourceFixed = ({ type }: IngredientNutrientSource): boolean =>
  match(type)
    .with("nutrition_label", "entered", () => true)
    .with("food_composition", "estimated", () => false)
    .exhaustive();

const findSentTimeZone = (stores: DishKindStores, mealId: RecordId): string => {
  const meal = stores.meal.find(mealId);
  if (meal === undefined) {
    throw new Error(`料理の食事が無い: ${mealId}`);
  }
  return meal.sentTimeZone;
};

const scheduleEstimation = (
  stores: DishKindStores,
  dish: Parameters<typeof scheduleDishEstimation>[1],
  request: SyncRequestContext,
  addChange: (change: RecordChangeTarget<AddedRecordType>) => void,
): void => {
  stores.writeEstimationEvents(addChange, (writes) =>
    scheduleDishEstimation(writes, dish, request.receivedAt, request.timeZone),
  );
};

const isAcceptableQuantity = (current: Dish, quantity: DishQuantityCorrection): boolean =>
  current.quantity !== undefined &&
  isWithinAcceptedRange("dishQuantity", quantity.value) &&
  quantity.proportionedIngredients.every((ingredient) =>
    isWithinAcceptedRange("ingredientQuantity", ingredient.quantity),
  );
