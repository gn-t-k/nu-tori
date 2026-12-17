import type { RecordType } from "./record-type";
import type { LedgerChange } from "./sync-ledger/ledger-change";

export type SyncChange = LedgerChange<RecordType, unknown>;
