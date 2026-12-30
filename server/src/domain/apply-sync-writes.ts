import { match } from "ts-pattern";
import { computeUsageEvents } from "./compute-usage-events";
import { createRecordLedger } from "./create-record-ledger";
import type { RecordKindStores } from "./record-kind-stores";
import type { RecordType } from "./record-type";
import { type SyncPushSource, timeZoneOfPushSource } from "./sync-push-source";
import { toSyncRequestContext } from "./sync-request-context";
import type { LedgerStore } from "./sync-ledger/ledger-store";
import type { PushedResult } from "./sync-ledger/pushed-result";
import type { SyncWrite } from "./sync-write";
import type { UsageEvent } from "./usage-event";

export const applySyncWrites = (
  ledgerStore: LedgerStore<RecordType>,
  stores: RecordKindStores,
  request: {
    source: SyncPushSource;
    writes: readonly SyncWrite[];
    isFinalBatch: boolean;
    receivedAt: Date;
  },
): {
  results: PushedResult<RecordType, unknown>[];
  usageEvents: UsageEvent[];
} => {
  const { source, receivedAt } = request;
  const pushed = createRecordLedger(
    ledgerStore,
    stores,
    toSyncRequestContext({ timeZone: timeZoneOfPushSource(source), receivedAt }),
  ).push(request);
  const writeEvents = [
    ...pushed.rejectedWrites.map((rejected): UsageEvent => ({
      name: "sync_write_rejected",
      ...rejected,
    })),
    ...pushed.usageEvents,
  ];
  return {
    results: pushed.results,
    usageEvents: match(source)
      .with({ type: "device" }, ({ clientState }) =>
        computeUsageEvents({
          clientState,
          receivedAt,
          previousRequestReceivedAt: pushed.previousRequestReceivedAt,
          writeEvents,
        }),
      )
      .with({ type: "plugin" }, () => writeEvents)
      .exhaustive(),
  };
};
