import type { EstimationWrites } from "../estimation/domain/estimation-writes";
import type { ReplyWrites } from "../reply/domain/reply-writes";
import type { createRecordLedger } from "./create-record-ledger";
import type { RecordKindStores } from "./record-kind-stores";
import type { RecordType } from "./record-type";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";
import type { SyncRequestContext } from "./sync-request-context";

export type RecordChangeWrites = {
  addChange: (change: RecordChangeTarget<RecordType>) => void;
  appendSyncWrites: (
    stores: RecordKindStores,
    context: SyncRequestContext,
    ...append: Parameters<RecordLedger["appendToCreatingRequest"]>
  ) => ReturnType<RecordLedger["appendToCreatingRequest"]>;
  estimation: EstimationWrites;
  reply: ReplyWrites;
};

type RecordLedger = ReturnType<typeof createRecordLedger>;
