import { closeMealCorrectionUndo } from "../../ai-utterance/domain/close-meal-correction-undo";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { EstimationAddedRecordType } from "../../estimation/domain/estimation-added-record-type";
import { computeReestimatedDishEditedEvents } from "./compute-reestimated-dish-edited-events";

export const decideDishEdit = (
  stores: Pick<RecordKindStores, "dish" | "correctedDishSnapshot">,
  { dishId, editedAt, addedChanges, usageEvents, commit, ...edited }: DishEdit,
): WriteDecision<DishEditAddedRecordType> => ({
  ...edited,
  result: "applied",
  addedChanges: [{ recordType: "dish", recordId: dishId }, ...addedChanges],
  usageEvents: [
    ...usageEvents,
    ...computeReestimatedDishEditedEvents(stores.dish, dishId, "corrected", editedAt),
  ],
  commit: (receiptId, addChange) => {
    closeMealCorrectionUndo(stores, { type: "dish", dishId }, addChange);
    commit(receiptId, addChange);
  },
});

export type DishEditAddedRecordType =
  | "ai_utterance"
  | "dish"
  | "ingredient"
  | EstimationAddedRecordType;

type DishEdit = Omit<
  Extract<WriteDecision<DishEditAddedRecordType>, { result: "applied" }>,
  "result"
> & { dishId: RecordId; editedAt: Date };
