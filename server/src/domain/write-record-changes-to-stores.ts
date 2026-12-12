import { openEstimationEventWrites } from "../estimation/domain/open-estimation-event-writes";
import { writeReplyEvents } from "../reply/domain/write-reply-events";
import { usualDishesInputRecordTypes } from "../usual-dishes/domain/usual-dishes-input-record-types";
import { usualDishesRecordId } from "../usual-dishes/domain/usual-dishes-record-id";
import type { RecordChangeWrites } from "./record-change-writes";
import type { RecordType } from "./record-type";
import type { LedgerStore } from "./sync-ledger/ledger-store";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";

export const writeRecordChangesToStores = <T>(
  ledgerStore: Pick<LedgerStore<RecordType>, "transaction" | "insertRecordChange">,
  stores: Parameters<typeof openEstimationEventWrites>[0] & Parameters<typeof writeReplyEvents>[0],
  run: (writes: RecordChangeWrites) => T,
): T => {
  let changedUsualDishesInput = false;
  const addChange = (change: RecordChangeTarget<RecordType>): void => {
    ledgerStore.insertRecordChange({ ...change, writeId: undefined });
    changedUsualDishesInput ||= usualDishesInputRecordTypes.has(change.recordType);
  };
  return ledgerStore.transaction(() => {
    const estimation = openEstimationEventWrites(stores, addChange);
    const result = writeReplyEvents(stores, addChange, (reply) =>
      run({ addChange, estimation: estimation.writes, reply }),
    );
    estimation.addChanges();
    if (changedUsualDishesInput) {
      addChange({ recordType: "usual_dishes", recordId: usualDishesRecordId });
    }
    return result;
  });
};
