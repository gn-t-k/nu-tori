import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { mealAwaitsEstimation } from "../../meal-estimation-status/domain/meal-awaits-estimation";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { RejectionReason } from "../../domain/rejection-reason";
import { computeTargetDeletedEstimationEvents } from "../../estimation/domain/compute-target-deleted-estimation-events";
import type { SyncRequestContext } from "../../domain/sync-request-context";
import { scheduleDishReestimation } from "../../estimation/domain/schedule-dish-reestimation";
import { computeReestimatedDishEditedEvents } from "./compute-reestimated-dish-edited-events";
import { dishAwaitsEstimation } from "./dish-awaits-estimation";
import { deleteDishes } from "./delete-dishes";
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
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (dishId) => readStoredRecord(stores.dish, dishId),
});

type AddedRecordType =
  | "ingredient"
  | "dish_estimation_status"
  | "meal_estimation_status"
  | "usual_dishes";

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
  if (!isAcceptableName(name)) {
    return rejectWrite("create", dishId, "out_of_range");
  }
  return {
    result: "applied",
    writeKind: "create",
    recordId: dishId,
    addedChanges: [{ recordType: "dish_estimation_status", recordId: dishId }],
    usageEvents: [],
    commit: (_receiptId, addChange) => {
      stores.dish.insert({ id: dishId, mealId, name, positionInMeal });
      scheduleReestimation(
        stores,
        { id: dishId, mealSentTimeZone: meal.sentTimeZone },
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
    (renamed && !isAcceptableName(name)) ||
    (quantity !== undefined && !isAcceptableQuantity(current, quantity))
  ) {
    return reject("out_of_range");
  }
  const quantityCorrection =
    quantity !== undefined && quantity.value !== current.quantity?.value ? quantity : undefined;
  if (!renamed && quantityCorrection === undefined) {
    return { result: "unchanged", writeKind: "update", recordId: dishId };
  }
  const reestimates = renamed && !hasOnlyNutritionLabelIngredients(stores, currentIngredientIds);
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
        const meal = stores.meal.find(current.mealId);
        if (meal === undefined) {
          throw new Error(`料理の食事が無い: ${current.mealId}`);
        }
        scheduleReestimation(
          stores,
          { id: dishId, mealSentTimeZone: meal.sentTimeZone },
          request,
          addChange,
        );
      }
    },
  };
};

const hasOnlyNutritionLabelIngredients = (
  stores: DishKindStores,
  currentIngredientIds: readonly RecordId[],
): boolean =>
  currentIngredientIds.length > 0 &&
  currentIngredientIds.every(
    (id) => stores.ingredient.find(id)?.nutrientSource.type === "nutrition_label",
  );

const scheduleReestimation = (
  stores: DishKindStores,
  dish: Parameters<typeof scheduleDishReestimation>[1],
  request: SyncRequestContext,
  addChange: (change: RecordChangeTarget<AddedRecordType>) => void,
): void => {
  stores.writeEstimationEvents(addChange, (writes) =>
    scheduleDishReestimation(writes, dish, request.receivedAt, request.timeZone),
  );
};

// 端末と同じ数え方（docs/agents/shared-rules.md）。対になっていないサロゲートは保存で別の字に置き換わるので受け付けない
const isAcceptableName = (name: string): boolean =>
  name.isWellFormed() &&
  [name.trim(), name].every((counted) =>
    isWithinAcceptedRange("dishNameTrimmedLength", Array.from(counted).length),
  );

const isAcceptableQuantity = (current: Dish, quantity: DishQuantityCorrection): boolean =>
  current.quantity !== undefined &&
  isWithinAcceptedRange("dishQuantity", quantity.value) &&
  quantity.proportionedIngredients.every((ingredient) =>
    isWithinAcceptedRange("ingredientQuantity", ingredient.quantity),
  );

const isSameIdSet = (left: readonly string[], right: readonly string[]): boolean => {
  const rightSet = new Set(right);
  return (
    new Set(left).size === left.length &&
    left.length === rightSet.size &&
    left.every((id) => rightSet.has(id))
  );
};
