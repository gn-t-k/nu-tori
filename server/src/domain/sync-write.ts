import type { createRecordKinds } from "./create-record-kinds";
import type { KindWrites } from "./sync-ledger/record-kind";
import type { WriteBase } from "./sync-ledger/write-base";

export type SyncWrite = WriteOfKind<ReturnType<typeof createRecordKinds>[number]>;

type WriteOfKind<TKind> = TKind extends {
  writes: KindWrites<infer TWrite extends WriteBase, string> | undefined;
}
  ? TWrite
  : never;
