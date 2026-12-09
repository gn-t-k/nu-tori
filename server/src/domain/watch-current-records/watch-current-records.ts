import type { RecordId } from "../record-id";
import type { CurrentRecord } from "../sync-ledger/current-record";
import type { RecordChangeTarget } from "../sync-ledger/record-change-target";

export type WatchedKind<TName extends string> = {
  name: TName;
  readCurrent(recordId: RecordId): CurrentRecord<unknown>;
};

export const watchCurrentRecords = <TName extends string>(
  addChange: (change: RecordChangeTarget<TName>) => void,
): {
  watch: (kind: WatchedKind<TName>, recordId: RecordId) => void;
  addChanges: () => void;
} => {
  const watched = new Map<
    string,
    { kind: WatchedKind<TName>; recordId: RecordId; before: CurrentRecord<unknown> }
  >();
  return {
    watch: (kind, recordId) => {
      const key = `${kind.name}:${recordId}`;
      if (!watched.has(key)) {
        watched.set(key, { kind, recordId, before: kind.readCurrent(recordId) });
      }
    },
    addChanges: () => {
      for (const { kind, recordId, before } of watched.values()) {
        if (!isSameRecord(before, kind.readCurrent(recordId))) {
          addChange({ recordType: kind.name, recordId });
        }
      }
    },
  };
};

const isSameRecord = (a: CurrentRecord<unknown>, b: CurrentRecord<unknown>): boolean =>
  a.status === "value" && b.status === "value"
    ? JSON.stringify(a.value) === JSON.stringify(b.value)
    : a.status === b.status;
