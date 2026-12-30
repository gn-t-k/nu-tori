import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import { generateRecordId, type RecordId } from "../record-id";
import type { SyncClientState } from "../sync-client-state";
import type { SyncPushSource } from "../sync-push-source";
import type { SyncWriteOutcome } from "../sync-write-outcome";
import type { RejectionReason } from "../rejection-reason";
import type { UsageEvent } from "../usage-event";
import type { CurrentRecord } from "./current-record";
import type { LedgerChange } from "./ledger-change";
import type { LedgerStore } from "./ledger-store";
import type { PushedResult } from "./pushed-result";
import type { RecordChangeTarget } from "./record-change-target";
import type { RecordKind, WhenGone, WriteDecision } from "./record-kind";
import type { WriteBase } from "./write-base";
import type { WriteKind } from "./write-kind";

export type { AppliedWriteReceiptId, WriteReceiptId };

export const createSyncLedger = <
  TRecordType extends string,
  TKindName extends TRecordType,
  TWrite extends WriteBase,
  TValue,
>(
  store: LedgerStore<TRecordType>,
  kinds: readonly RecordKind<TKindName, TWrite, TValue, TKindName, TKindName>[],
) => {
  type Kind = (typeof kinds)[number];
  const changesPerPull = 500;

  const push = (request: {
    source: SyncPushSource;
    writes: readonly TWrite[];
    isFinalBatch: boolean;
    receivedAt: Date;
  }) =>
    store.transaction(() => {
      const previousRequestReceivedAt = store.findLatestDeviceRequestReceivedAt();
      const requestLogId = generateRecordId();
      store.insertPushRequestLog({
        id: requestLogId,
        receivedAt: request.receivedAt,
        source: request.source,
        isFinalBatch: request.isFinalBatch,
      });
      const applied = request.writes.map((write, positionInRequest) =>
        applyWrite(write, { requestLogId, positionInRequest }),
      );
      const results = applied.map(
        ({ writeId, outcome, rejectedTarget }): PushedResult<TRecordType, TValue> => ({
          writeId,
          outcome,
          rejectedRecord:
            rejectedTarget === undefined
              ? undefined
              : {
                  recordType: rejectedTarget.owner.name,
                  recordId: rejectedTarget.recordId,
                  current: readRejectedCurrent(rejectedTarget.owner, rejectedTarget.recordId),
                },
        }),
      );
      return {
        results,
        rejectedWrites: applied.flatMap(({ rejectedWrite }) => rejectedWrite ?? []),
        usageEvents: applied.flatMap(({ usageEvents }) => usageEvents),
        previousRequestReceivedAt,
      };
    });

  const appendToCreatingRequest = (
    created: RecordChangeTarget<TRecordType>,
    writes: readonly TWrite[],
  ): R.Result<UsageEvent[], AppendedWriteRejectedError> => {
    try {
      return R.succeed(
        store.transaction(() => {
          const { requestLogId, nextPosition } = store.findCreatingRequest(created);
          return writes.flatMap((write, index) => {
            const { rejectedWrite, usageEvents } = applyWrite(write, {
              requestLogId,
              positionInRequest: nextPosition + index,
            });
            if (rejectedWrite !== undefined) {
              throw new AppendedWriteRejectedError({ reason: rejectedWrite.reason });
            }
            return usageEvents;
          });
        }),
      );
    } catch (error) {
      if (isAppendedWriteRejectedError(error)) {
        return R.fail(error);
      }
      throw error;
    }
  };

  const applyWrite = (
    write: TWrite,
    placement: { requestLogId: string; positionInRequest: number },
  ): ReturnType<typeof settle> & {
    rejectedWrite: RejectedWrite<TRecordType> | undefined;
    usageEvents: readonly UsageEvent[];
  } => {
    const previousReceipt = store.findWriteReceipt(write.id);
    if (previousReceipt !== undefined) {
      return {
        ...settle(write.id, previousReceipt.outcome, () => ({
          owner: findOwner(previousReceipt.recordType, "登録簿に無い種類の控え"),
          recordId: previousReceipt.recordId,
        })),
        rejectedWrite: undefined,
        usageEvents: [],
      };
    }
    const owner = kinds.find((kind) => kind.writes?.isWrite(write) === true);
    if (owner?.writes === undefined) {
      throw new Error(`登録簿に無い書き込み: ${write.type}`);
    }
    const decision = owner.writes.decide(write);
    const outcome = toOutcome(decision);
    store.insertWriteReceipt({
      writeId: write.id,
      ...placement,
      kind: decision.writeKind,
      recordType: owner.name,
      recordId: decision.recordId,
      outcome,
    });
    const { changedRecordId, addedChanges } = commitDecision(decision, write.id);
    const changedKeys = new Set<string>();
    if (changedRecordId !== undefined) {
      changedKeys.add(`${owner.name}:${changedRecordId}`);
      store.insertRecordChange({
        recordType: owner.name,
        recordId: changedRecordId,
        writeId: write.id,
      });
    }
    for (const added of addedChanges) {
      const key = `${added.recordType}:${added.recordId}`;
      if (!changedKeys.has(key)) {
        changedKeys.add(key);
        store.insertRecordChange({ ...added, writeId: undefined });
      }
    }
    if (decision.result === "applied") {
      for (const follower of kinds) {
        if (follower.follows?.sources.includes(owner.name) !== true) {
          continue;
        }
        for (const recordId of follower.follows.afterSourceApplied(
          WriteReceiptId.issue(write.id),
        )) {
          store.insertRecordChange({ recordType: follower.name, recordId, writeId: undefined });
        }
      }
    }
    return {
      ...settle(write.id, outcome, () => ({ owner, recordId: decision.recordId })),
      rejectedWrite:
        decision.result === "rejected"
          ? { writeKind: decision.writeKind, recordType: owner.name, reason: decision.reason }
          : undefined,
      usageEvents: decision.result === "applied" ? decision.usageEvents : [],
    };
  };

  const pull = (request: {
    clientState: SyncClientState;
    afterSequence: number;
    receivedAt: Date;
  }) =>
    store.transaction(() => {
      const previousRequestReceivedAt = store.findLatestDeviceRequestReceivedAt();
      store.insertPullRequestLog({
        id: generateRecordId(),
        receivedAt: request.receivedAt,
        clientState: request.clientState,
        afterSequence: request.afterSequence,
      });
      const found = store.findLatestChangePerRecord(request.afterSequence, changesPerPull + 1);
      const pulled = found.slice(0, changesPerPull);
      return {
        changes: readChanges(pulled),
        hasMore: found.length > changesPerPull,
        lastSequence: pulled.at(-1)?.sequence,
        previousRequestReceivedAt,
      };
    });

  const pullHistory = (request: {
    recordTypes: readonly TKindName[];
    beforeSequence: number | undefined;
  }) =>
    store.transaction(() => {
      const found = store.findNewestChangePerRecordOfTypes(
        request.recordTypes,
        request.beforeSequence,
        changesPerPull + 1,
      );
      const pulled = found.slice(0, changesPerPull);
      const nextBeforeSequence =
        found.length > changesPerPull ? pulled.at(-1)?.sequence : undefined;
      return {
        changes: readChanges(pulled),
        nextBeforeSequence,
        newestSequence: store.findNewestSequence(),
        restReceivedBy:
          nextBeforeSequence === undefined
            ? undefined
            : store.findLatestReceivedAtOfChangesBefore(nextBeforeSequence),
      };
    });

  const readChanges = (
    pulled: ReturnType<LedgerStore<TRecordType>["findLatestChangePerRecord"]>,
  ): LedgerChange<TKindName, TValue>[] => {
    const valuesOfTypes = new Map(
      [...Map.groupBy(pulled, ({ recordType }) => recordType)].map(([recordType, ofType]) => [
        recordType,
        findOwner(recordType, "登録簿に無い種類の変更").findValues?.(
          ofType.map(({ recordId }) => recordId),
        ),
      ]),
    );
    return pulled.map((change): LedgerChange<TKindName, TValue> => {
      const owner = findOwner(change.recordType, "登録簿に無い種類の変更");
      const value = valuesOfTypes.get(change.recordType)?.get(change.recordId);
      return {
        sequence: change.sequence,
        recordType: owner.name,
        recordId: change.recordId,
        current:
          value === undefined
            ? readPulledCurrent(owner, change.recordId)
            : { status: "value", value },
      };
    });
  };

  const commitDecision = (
    decision: WriteDecision<TKindName>,
    writeId: string,
  ): { changedRecordId: RecordId | undefined; addedChanges: RecordChangeTarget<TKindName>[] } =>
    match(decision)
      .with({ result: "applied" }, ({ recordId, addedChanges, commit }) => {
        const addedInCommit: RecordChangeTarget<TKindName>[] = [];
        commit(AppliedWriteReceiptId.issue(writeId), (change) => {
          addedInCommit.push(change);
        });
        return { changedRecordId: recordId, addedChanges: [...addedChanges, ...addedInCommit] };
      })
      .with({ result: "ignored_tombstone" }, ({ recordId, commit }) => {
        commit?.(WriteReceiptId.issue(writeId));
        return { changedRecordId: recordId, addedChanges: [] };
      })
      .with({ result: "rejected" }, ({ redeliveredChanges, commit }) => {
        commit?.(WriteReceiptId.issue(writeId));
        return { changedRecordId: undefined, addedChanges: [...redeliveredChanges] };
      })
      .with(
        { result: "unchanged" },
        { result: "ignored_duplicate" },
        { result: "kept_corrected" },
        () => ({ changedRecordId: undefined, addedChanges: [] }),
      )
      .exhaustive();

  const settle = (
    writeId: string,
    outcome: SyncWriteOutcome,
    findRejectedTarget: () => { owner: Kind; recordId: RecordId },
  ) =>
    outcome.result === "rejected"
      ? { writeId, outcome, rejectedTarget: findRejectedTarget() }
      : { writeId, outcome, rejectedTarget: undefined };

  const findOwner = (recordType: TRecordType, missingMessage: string) => {
    const owner = kinds.find((kind) => kind.name === recordType);
    if (owner === undefined) {
      throw new Error(`${missingMessage}: ${recordType}`);
    }
    return owner;
  };

  const readRejectedCurrent = (owner: Kind, recordId: RecordId): CurrentRecord<TValue> => {
    const current = owner.readCurrent(recordId);
    match(current.status)
      .with("value", "absent", () => undefined)
      .with("deleted", () => ensureKeepsDeletionMarks(owner, recordId))
      .exhaustive();
    return current;
  };

  const readPulledCurrent = (owner: Kind, recordId: RecordId): CurrentRecord<TValue> => {
    const current = owner.readCurrent(recordId);
    match(current.status)
      .with("value", () => undefined)
      .with("deleted", () => ensureKeepsDeletionMarks(owner, recordId))
      .with("absent", () => ensureDeliversAbsence(owner, recordId))
      .exhaustive();
    return current;
  };

  return { push, appendToCreatingRequest, pull, pullHistory };
};

export class AppendedWriteRejectedError extends ErrorFactory({
  name: "AppendedWriteRejectedError",
  message: "要求に続けて当てる書き込みを、帳簿が受け付けなかった",
  fields: ErrorFactory.fields<{ reason: RejectionReason }>(),
}) {}

const isAppendedWriteRejectedError = (error: unknown): error is AppendedWriteRejectedError =>
  error instanceof Error && error.name === "AppendedWriteRejectedError";

const toOutcome = (decision: WriteDecision<string>): SyncWriteOutcome =>
  match(decision)
    .with({ result: "applied" }, { result: "unchanged" }, () => ({ result: "applied" }) as const)
    .with(
      { result: "ignored_duplicate" },
      { result: "ignored_tombstone" },
      { result: "kept_corrected" },
      ({ result }) => ({ result }),
    )
    .with({ result: "rejected" }, ({ reason }) => ({ result: "rejected", reason }) as const)
    .exhaustive();

const ensureKeepsDeletionMarks = (
  owner: { name: string; whenGone: WhenGone },
  recordId: string,
): void =>
  match(owner.whenGone)
    .with("deletion_mark", () => undefined)
    .with("absence", "never", () => {
      throw new Error(`削除の印を持たない種類の削除の印: ${owner.name} ${recordId}`);
    })
    .exhaustive();

const ensureDeliversAbsence = (
  owner: { name: string; whenGone: WhenGone },
  recordId: string,
): void =>
  match(owner.whenGone)
    .with("absence", () => undefined)
    .with("deletion_mark", "never", () => {
      throw new Error(`変更の並びが指す記録も削除の印も無い: ${owner.name} ${recordId}`);
    })
    .exhaustive();

class WriteReceiptId {
  // TypeScript の型は構造で比べるので、公開の欄だけだと `{ value: "..." }` のオブジェクトも控えの ID として通る。
  // 値を ES の private の欄に持たせ、帳簿が作ったものだけを通す
  readonly #value: string;

  protected constructor(value: string) {
    this.#value = value;
  }

  get value(): string {
    return this.#value;
  }

  static issue(writeId: string): WriteReceiptId {
    return new WriteReceiptId(writeId);
  }
}

// 当てた書き込みの控え。変更の並びと結ぶので、受け取った順で並べる修正の行はこれだけを受ける
class AppliedWriteReceiptId extends WriteReceiptId {
  readonly applied = true;

  static override issue(writeId: string): AppliedWriteReceiptId {
    return new AppliedWriteReceiptId(writeId);
  }
}

type RejectedWrite<TRecordType extends string> = {
  writeKind: WriteKind;
  recordType: TRecordType;
  reason: RejectionReason;
};
