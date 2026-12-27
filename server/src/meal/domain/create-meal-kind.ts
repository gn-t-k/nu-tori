import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { DishStore } from "../../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../../dish-estimation-status/domain/dish-estimation-status-store";
import type { EstimationStore } from "../../estimation/domain/estimation-store";
import { scheduleMealEstimation } from "../../estimation/domain/schedule-meal-estimation";
import type { EstimationScheduleStore } from "../../estimation/domain/estimation-schedule-store";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { SyncRequestContext } from "../../domain/sync-request-context";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { RejectionReason } from "../../domain/rejection-reason";
import { readStoredRecord } from "../../domain/sync-ledger/read-stored-record";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { MealFeedbackStore } from "../../meal-feedback/domain/meal-feedback-store";
import type { MealEstimationStatusStore } from "../../meal-estimation-status/domain/meal-estimation-status-store";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import { isAcceptableSentTextBody } from "../../sent-text/domain/is-acceptable-sent-text-body";
import type { SentTextStore } from "../../sent-text/domain/sent-text-store";
import { computeMealReceivedEvent } from "./compute-meal-received-event";
import { decideCreateUsualDishMeal } from "./decide-create-usual-dish-meal";
import type { Meal } from "./meal";
import { isPhotoMealEntryMethod } from "./meal-entry-method";
import type { MealPhotoStore } from "./meal-photo-store";
import type { MealStore } from "./meal-store";
import { planMealDeletion } from "./plan-meal-deletion";
import { type MealWrite, mealWriteTypes } from "./meal-write";

export const createMealKind = (
  stores: MealKindStores,
  request: SyncRequestContext,
): RecordKind<"meal", MealWrite, Meal, AddedRecordType> => ({
  name: "meal",
  writes: {
    isWrite: (write): write is MealWrite => mealWriteTypes.includes(write.type),
    decide: (write) =>
      match(write)
        .with({ type: "create_meal" }, (create) => decideCreate(stores, create, request))
        .with({ type: "create_usual_dish_meal" }, (create) =>
          decideCreateUsualDishMeal(stores, create),
        )
        .with({ type: "delete_meal" }, ({ mealId }) =>
          decideDelete(stores, mealId, request.receivedAt),
        )
        .with({ type: "update_meal" }, ({ mealId, eatenAt }) =>
          decideUpdate(stores, mealId, eatenAt),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (recordId) => readStoredRecord(stores.meal, recordId),
});

type AddedRecordType =
  | "meal"
  | "sent_text"
  | "sent_text_status"
  | "meal_estimation_status"
  | "meal_feedback"
  | "dish"
  | "ingredient"
  | "dish_estimation_status";

type MealKindStores = {
  meal: MealStore;
  mealPhoto: MealPhotoStore;
  estimationSchedule: EstimationScheduleStore;
  estimation: EstimationStore;
  writeEstimationEvents: RecordKindStores["writeEstimationEvents"];
  dish: DishStore;
  dishEstimationStatus: DishEstimationStatusStore;
  mealEstimationStatus: MealEstimationStatusStore;
  ingredient: IngredientStore;
  sentText: SentTextStore;
  mealFeedback: MealFeedbackStore;
};

type NewMeal = Extract<MealWrite, { type: "create_meal" }>["meal"];

const decideCreate = (
  stores: MealKindStores,
  { meal: newMeal, sentText }: Extract<MealWrite, { type: "create_meal" }>,
  request: SyncRequestContext,
): WriteDecision<AddedRecordType> => {
  const store = stores.meal;
  const { entryMethod, photoIds } = newMeal;
  if (store.hasDeletion(newMeal.id)) {
    return discarded(store, newMeal, { result: "ignored_tombstone" });
  }
  if (store.find(newMeal.id) !== undefined) {
    return { result: "ignored_duplicate", writeKind: "create", recordId: newMeal.id };
  }
  if (
    !isWithinAcceptedRange("mealPhotoCount", photoIds.length) ||
    !isWithinAcceptedRange("mealUtcOffsetSeconds", newMeal.eatenAtUtcOffsetSeconds) ||
    (sentText !== undefined && !isAcceptableSentTextBody(sentText.body))
  ) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "out_of_range",
      redeliveredChanges: [],
    });
  }
  if (new Set(photoIds).size !== photoIds.length) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "duplicate_photo_ids",
      redeliveredChanges: [],
    });
  }
  if (!isPhotoMealEntryMethod(entryMethod)) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "invalid_entry_method",
      redeliveredChanges: [],
    });
  }
  if (!isTimeZoneName(newMeal.sentTimeZone)) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "invalid_time_zone",
      redeliveredChanges: [],
    });
  }
  if (sentText !== undefined && stores.sentText.find(sentText.id) !== undefined) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "sent_text_already_used",
      redeliveredChanges: [],
    });
  }
  if (store.findUsedPhotoIds(photoIds).length > 0) {
    return discarded(store, newMeal, {
      result: "rejected",
      reason: "photo_already_used",
      redeliveredChanges: [],
    });
  }
  const meal: Meal = { ...newMeal, entryMethod, sentTextId: sentText?.id };
  return {
    result: "applied",
    writeKind: "create",
    recordId: meal.id,
    addedChanges: [
      { recordType: "meal_estimation_status", recordId: meal.id },
      ...(sentText === undefined
        ? []
        : [
            { recordType: "sent_text" as const, recordId: sentText.id },
            { recordType: "sent_text_status" as const, recordId: sentText.id },
          ]),
    ],
    usageEvents: [computeMealReceivedEvent(store, meal, { entryMethod })],
    commit: (_receiptId, addChange) => {
      if (sentText !== undefined) {
        stores.sentText.insert({
          ...sentText,
          sentAt: meal.sentAt,
          timeZone: meal.sentTimeZone,
        });
        stores.sentText.insertClassification({
          sentTextId: sentText.id,
          classifiedAt: request.receivedAt,
          result: "meal",
        });
      }
      store.insert(meal);
      stores.writeEstimationEvents(addChange, (writes) =>
        scheduleMealEstimation(stores, writes, meal, request.receivedAt, request.timeZone),
      );
    },
  };
};

const discarded = (
  store: MealStore,
  newMeal: NewMeal,
  outcome:
    | { result: "ignored_tombstone" }
    | { result: "rejected"; reason: RejectionReason; redeliveredChanges: readonly [] },
): WriteDecision<AddedRecordType> => {
  const usedPhotoIds = store.findUsedPhotoIds(newMeal.photoIds);
  const unusedPhotoIds = [...new Set(newMeal.photoIds)].filter(
    (photoId) => !usedPhotoIds.includes(photoId),
  );
  return {
    ...outcome,
    writeKind: "create",
    recordId: newMeal.id,
    commit: (receiptId: WriteReceiptId) => {
      store.insertPhotoDeletions(unusedPhotoIds, receiptId);
    },
  };
};

const decideDelete = (
  stores: MealKindStores,
  mealId: RecordId,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  const store = stores.meal;
  if (store.hasDeletion(mealId)) {
    return { result: "ignored_tombstone", writeKind: "delete", recordId: mealId };
  }
  const { addedChanges, usageEvents, commit } = planMealDeletion(stores, mealId, receivedAt);
  return {
    result: "applied",
    writeKind: "delete",
    recordId: mealId,
    addedChanges,
    usageEvents,
    commit: (receiptId) => {
      commit(receiptId, () => {
        store.insertDeletion(receiptId);
      });
    },
  };
};

// 時刻を確かめない（#188 の作る書き込みと同じ）
const decideUpdate = (
  stores: MealKindStores,
  mealId: RecordId,
  eatenAt: Date,
): WriteDecision<AddedRecordType> => {
  const store = stores.meal;
  const meal = store.find(mealId);
  if (meal === undefined) {
    return rejectWrite("update", mealId, "record_not_found");
  }
  if (meal.eatenAt.getTime() === eatenAt.getTime()) {
    return { result: "unchanged", writeKind: "update", recordId: mealId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId: mealId,
    addedChanges: stores.dish
      .findIdsOfMeal(mealId)
      .map((recordId) => ({ recordType: "dish" as const, recordId })),
    usageEvents: [],
    commit: (receiptId) => {
      store.insertEatenAtCorrection(receiptId, eatenAt);
    },
  };
};
