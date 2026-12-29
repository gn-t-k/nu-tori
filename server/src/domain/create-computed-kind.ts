import type { computedRecordKinds } from "./computed-record-kinds";
import type { RecordType } from "./record-type";
import { createServerOnlyKind } from "./sync-ledger/create-server-only-kind";
import type { RecordKind } from "./sync-ledger/record-kind";

export const createComputedKind = <
  TKind extends (typeof computedRecordKinds)[keyof typeof computedRecordKinds],
  TValue,
>(
  { name, recordId, afterDeviceWritesTo }: TKind,
  read: () => TValue | undefined,
): RecordKind<TKind["name"], never, TValue, never, RecordType> =>
  createServerOnlyKind<TKind["name"], TValue, RecordType>({
    name,
    follows: { sources: afterDeviceWritesTo, afterSourceApplied: () => [recordId] },
    whenGone: "absence",
    find: read,
  });
