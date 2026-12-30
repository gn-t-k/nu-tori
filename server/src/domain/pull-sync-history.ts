import { createRecordLedger } from "./create-record-ledger";
import { isTimeZoneName } from "./is-time-zone-name";
import type { RecordKindStores } from "./record-kind-stores";
import type { RecordType } from "./record-type";
import { recordTypes } from "./record-types";
import type { SyncChange } from "./sync-change";
import type { LedgerStore } from "./sync-ledger/ledger-store";

export const pullSyncHistory = (
  ledgerStore: LedgerStore<RecordType>,
  stores: RecordKindStores,
  request: {
    kinds: readonly string[];
    beforeSequence: number | undefined;
    timeZone: string;
    receivedAt: Date;
  },
): { changes: SyncChange[]; nextBeforeSequence: number | undefined } =>
  createRecordLedger(ledgerStore, stores, {
    receivedAt: request.receivedAt,
    timeZone: isTimeZoneName(request.timeZone) ? request.timeZone : undefined,
  }).pullHistory({
    recordTypes: recordTypes.filter((recordType) => request.kinds.includes(recordType)),
    beforeSequence: request.beforeSequence,
  });
