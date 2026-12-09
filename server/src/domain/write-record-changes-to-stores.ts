import { openEstimationEventWrites } from "../estimation/domain/open-estimation-event-writes";
import { writeReplyEvents } from "../reply/domain/write-reply-events";
import type { RecordChangeWrites } from "./record-change-writes";
import type { RecordType } from "./record-type";
import type { LedgerStore } from "./sync-ledger/ledger-store";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";

export const writeRecordChangesToStores = <T>(
  ledgerStore: Pick<LedgerStore<RecordType>, "transaction" | "insertRecordChange">,
  stores: Parameters<typeof openEstimationEventWrites>[0] & Parameters<typeof writeReplyEvents>[0],
  run: (writes: RecordChangeWrites) => T,
): T => {
  const addChange = (change: RecordChangeTarget<RecordType>): void => {
    ledgerStore.insertRecordChange({ ...change, writeId: undefined });
  };
  return ledgerStore.transaction(() => {
    const estimation = openEstimationEventWrites(stores, addChange);
    const result = writeReplyEvents(stores, addChange, (reply) =>
      run({ addChange, estimation: estimation.writes, reply }),
    );
    estimation.addStatusChanges();
    return result;
  });
};
