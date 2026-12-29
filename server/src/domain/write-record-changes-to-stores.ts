import { openEstimationEventWrites } from "../estimation/domain/open-estimation-event-writes";
import { writeReplyEvents } from "../reply/domain/write-reply-events";
import { usualDishesRecordId } from "../usual-dishes/domain/usual-dishes-record-id";
import { usualDishesSourceRecordTypes } from "../usual-dishes/domain/usual-dishes-source-record-types";
import { usualMealTimesRecordId } from "../usual-meal-times/domain/usual-meal-times-record-id";
import { createRecordLedger } from "./create-record-ledger";
import type { RecordChangeWrites } from "./record-change-writes";
import type { RecordType } from "./record-type";
import type { LedgerStore } from "./sync-ledger/ledger-store";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";

export const writeRecordChangesToStores = <T>(
  ledgerStore: LedgerStore<RecordType>,
  stores: Parameters<typeof openEstimationEventWrites>[0] & Parameters<typeof writeReplyEvents>[0],
  run: (writes: RecordChangeWrites) => T,
): T => {
  const usualDishesSources: ReadonlySet<RecordType> = new Set(usualDishesSourceRecordTypes);
  let changedUsualDishesSource = false;
  let changedMeal = false;
  const addChange = (change: RecordChangeTarget<RecordType>): void => {
    ledgerStore.insertRecordChange({ ...change, writeId: undefined });
    changedUsualDishesSource ||= usualDishesSources.has(change.recordType);
    changedMeal ||= change.recordType === "meal";
  };
  return ledgerStore.transaction(() => {
    const estimation = openEstimationEventWrites(stores, addChange);
    const result = writeReplyEvents(stores, addChange, (reply) =>
      run({
        addChange,
        appendSyncWrites: (records, context, ...append) =>
          createRecordLedger(ledgerStore, records, context).appendToCreatingRequest(...append),
        estimation: estimation.writes,
        reply,
      }),
    );
    estimation.addStatusChanges();
    if (changedUsualDishesSource) {
      addChange({ recordType: "usual_dishes", recordId: usualDishesRecordId });
    }
    if (changedMeal) {
      addChange({ recordType: "usual_meal_times", recordId: usualMealTimesRecordId });
    }
    return result;
  });
};
