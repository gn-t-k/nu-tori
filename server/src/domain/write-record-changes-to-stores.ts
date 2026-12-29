import { openEstimationEventWrites } from "../estimation/domain/open-estimation-event-writes";
import { writeReplyEvents } from "../reply/domain/write-reply-events";
import { computedRecordKinds } from "./computed-record-kinds";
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
  const changedRecordTypes = new Set<RecordType>();
  const addChange = (change: RecordChangeTarget<RecordType>): void => {
    ledgerStore.insertRecordChange({ ...change, writeId: undefined });
    changedRecordTypes.add(change.recordType);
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
    for (const { name, recordId, afterChangesOf } of Object.values(computedRecordKinds)) {
      if (afterChangesOf.some((recordType) => changedRecordTypes.has(recordType))) {
        addChange({ recordType: name, recordId });
      }
    }
    return result;
  });
};
