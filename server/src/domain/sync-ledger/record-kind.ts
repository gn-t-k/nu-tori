import type { RecordId } from "../record-id";
import type { CurrentRecord } from "./current-record";
import type { RecordChangeTarget } from "./record-change-target";
import type { AppliedWriteReceiptId, WriteReceiptId } from "./create-sync-ledger";
import type { WriteBase } from "./write-base";
import type { WriteKind } from "./write-kind";
import type { RejectionReason } from "../rejection-reason";
import type { UsageEvent } from "../usage-event";

export type RecordKind<
  TName extends string,
  TWrite extends WriteBase,
  TValue,
  TAddedName extends string = never,
  TSourceName extends string = never,
> = {
  name: TName;
  writes: KindWrites<TWrite, TAddedName> | undefined;
  follows: KindFollows<TSourceName> | undefined;
  readCurrent(recordId: RecordId): CurrentRecord<TValue>;
  // 1件ずつ読むと遅い種類が持つ。値のあるものだけを返す
  findMany?(recordIds: readonly RecordId[]): ReadonlyMap<RecordId, TValue>;
  whenGone: WhenGone;
};

export type WhenGone = "deletion_mark" | "absence" | "never";

// 端末からの書き込みを受ける種類が宣言するもの。メソッドの書き方は、登録簿の配列に型の違う種類を並べるため（引数を双変にする）
export type KindWrites<TWrite extends WriteBase, TAddedName extends string = never> = {
  isWrite(write: WriteBase): write is TWrite;
  decide(write: TWrite): WriteDecision<TAddedName>;
};

export type KindFollows<TSourceName extends string> = {
  sources: readonly TSourceName[];
  afterSourceApplied: (receiptId: WriteReceiptId) => readonly RecordId[];
};

export type WriteDecision<TAddedName extends string = never> =
  | {
      result: "applied";
      writeKind: WriteKind;
      recordId: RecordId;
      addedChanges: readonly RecordChangeTarget<TAddedName>[];
      usageEvents: readonly UsageEvent[];
      commit: (
        receiptId: AppliedWriteReceiptId,
        addChange: (change: RecordChangeTarget<TAddedName>) => void,
      ) => void;
    }
  | {
      result: "unchanged" | "ignored_duplicate" | "kept_corrected";
      writeKind: WriteKind;
      recordId: RecordId;
    }
  | {
      result: "ignored_tombstone";
      writeKind: WriteKind;
      recordId: RecordId;
      commit?: (receiptId: WriteReceiptId) => void;
    }
  | {
      result: "rejected";
      writeKind: WriteKind;
      recordId: RecordId;
      reason: RejectionReason;
      // 端末は受け付けなかった記録の今の値しか受け取らないので、取りに行く変更の道で戻す（docs/agents/sync.md の原則4）
      redeliveredChanges: readonly RecordChangeTarget<TAddedName>[];
      commit?: (receiptId: WriteReceiptId) => void;
    };
