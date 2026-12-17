import { createRecordKinds } from "./create-record-kinds";
import type { RecordKindStores } from "./record-kind-stores";
import type { RecordType } from "./record-type";
import type { LedgerStore } from "./sync-ledger/ledger-store";
import { createSyncLedger } from "./sync-ledger/create-sync-ledger";
import type { SyncClientState } from "./sync-client-state";
import { toSyncRequestContext } from "./sync-request-context";
import type { SyncWrite } from "./sync-write";

export const createRecordLedger = (
  ledgerStore: LedgerStore<RecordType>,
  stores: RecordKindStores,
  request: { clientState: SyncClientState; receivedAt: Date },
) =>
  createSyncLedger<RecordType, RecordType, SyncWrite, unknown>(
    ledgerStore,
    createRecordKinds(stores, toSyncRequestContext(request)),
  );
