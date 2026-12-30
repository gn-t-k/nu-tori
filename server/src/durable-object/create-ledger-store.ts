import { and, count, desc, eq, gt, inArray, isNull, lt, max, sql } from "drizzle-orm";
import { drizzle, type DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import type { RecordType } from "../domain/record-type";
import type { SyncClientState } from "../domain/sync-client-state";
import type { SyncPushSource } from "../domain/sync-push-source";
import type { LedgerStore } from "../domain/sync-ledger/ledger-store";
import type { SyncWriteOutcome } from "../domain/sync-write-outcome";
import { syncLedgerTables } from "./sync-ledger-tables";

const {
  syncRequestLogs,
  syncPushLogs,
  syncPluginRequestLogs,
  syncPullLogs,
  syncWriteReceipts,
  syncWriteRejections,
  recordChanges,
  syncWriteRecordChanges,
} = syncLedgerTables;

export const createLedgerStore = (storage: DurableObjectStorage): LedgerStore<RecordType> => {
  const db = drizzle(storage);
  return {
    transaction: (run) => storage.transactionSync(run),
    findLatestDeviceRequestReceivedAt: () =>
      db
        .select({ receivedAt: syncRequestLogs.receivedAt })
        .from(syncRequestLogs)
        .leftJoin(
          syncPluginRequestLogs,
          eq(syncPluginRequestLogs.syncRequestLogId, syncRequestLogs.id),
        )
        .where(isNull(syncPluginRequestLogs.syncRequestLogId))
        .orderBy(desc(syncRequestLogs.receivedAt))
        .limit(1)
        .get()?.receivedAt,
    countWriteReceiptsAfter: (receivedAfter) =>
      db
        .select({ count: count() })
        .from(syncWriteReceipts)
        .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
        .where(gt(syncRequestLogs.receivedAt, receivedAfter))
        .get()?.count ?? 0,
    insertPushRequestLog: ({ id, receivedAt, source, isFinalBatch }) => {
      insertRequestLog(db, { id, receivedAt, clientState: toStoredClientState(source) });
      db.insert(syncPushLogs).values({ syncRequestLogId: id, isFinalBatch }).run();
      if (source.type === "plugin") {
        db.insert(syncPluginRequestLogs)
          .values({ syncRequestLogId: id, oauthClientId: source.clientId })
          .run();
      }
    },
    insertPullRequestLog: ({ id, receivedAt, clientState, afterSequence }) => {
      insertRequestLog(db, { id, receivedAt, clientState });
      db.insert(syncPullLogs)
        .values({ syncRequestLogId: id, afterChangeSequence: afterSequence })
        .run();
    },
    findWriteReceipt: (writeId) => {
      const row = db
        .select({
          result: syncWriteReceipts.result,
          reason: syncWriteRejections.reason,
          recordType: syncWriteReceipts.recordType,
          recordId: syncWriteReceipts.recordId,
        })
        .from(syncWriteReceipts)
        .leftJoin(
          syncWriteRejections,
          eq(syncWriteRejections.syncWriteReceiptId, syncWriteReceipts.id),
        )
        .where(eq(syncWriteReceipts.id, writeId))
        .get();
      return row === undefined
        ? undefined
        : { outcome: toOutcome(row), recordType: row.recordType, recordId: row.recordId };
    },
    insertWriteReceipt: ({
      writeId,
      requestLogId,
      positionInRequest,
      kind,
      recordType,
      recordId,
      outcome,
    }) => {
      db.insert(syncWriteReceipts)
        .values({
          id: writeId,
          syncRequestLogId: requestLogId,
          positionInRequest,
          kind,
          recordType,
          recordId,
          result: outcome.result,
        })
        .run();
      if (outcome.result === "rejected") {
        db.insert(syncWriteRejections)
          .values({ syncWriteReceiptId: writeId, reason: outcome.reason })
          .run();
      }
    },
    findCreatingRequest: ({ recordType, recordId }) => {
      const creating = db
        .select({ requestLogId: syncWriteReceipts.syncRequestLogId })
        .from(syncWriteReceipts)
        .where(
          and(
            eq(syncWriteReceipts.recordType, recordType),
            eq(syncWriteReceipts.recordId, recordId),
            eq(syncWriteReceipts.kind, "create"),
            eq(syncWriteReceipts.result, "applied"),
          ),
        )
        .get();
      const last =
        creating &&
        db
          .select({ position: max(syncWriteReceipts.positionInRequest) })
          .from(syncWriteReceipts)
          .where(eq(syncWriteReceipts.syncRequestLogId, creating.requestLogId))
          .get();
      if (creating === undefined || typeof last?.position !== "number") {
        throw new Error(`記録を作った書き込みの控えが無い: ${recordType} ${recordId}`);
      }
      return { requestLogId: creating.requestLogId, nextPosition: last.position + 1 };
    },
    isCreatedByPlugin: ({ recordType, recordId }) =>
      db
        .select({ id: syncWriteReceipts.id })
        .from(syncWriteReceipts)
        .innerJoin(
          syncPluginRequestLogs,
          eq(syncPluginRequestLogs.syncRequestLogId, syncWriteReceipts.syncRequestLogId),
        )
        .where(
          and(
            eq(syncWriteReceipts.recordType, recordType),
            eq(syncWriteReceipts.recordId, recordId),
            eq(syncWriteReceipts.kind, "create"),
            eq(syncWriteReceipts.result, "applied"),
          ),
        )
        .get() !== undefined,
    insertRecordChange: ({ recordType, recordId, writeId }) => {
      const change = db
        .insert(recordChanges)
        .values({ recordType, recordId })
        .returning({ sequence: recordChanges.sequence })
        .get();
      if (writeId !== undefined) {
        db.insert(syncWriteRecordChanges)
          .values({ recordChangeSequence: change.sequence, syncWriteReceiptId: writeId })
          .run();
      }
    },
    findLatestChangePerRecord: (afterSequence, limit) => {
      const latestSequence = sql<number>`max(${recordChanges.sequence})`;
      return db
        .select({
          sequence: latestSequence,
          recordType: recordChanges.recordType,
          recordId: recordChanges.recordId,
        })
        .from(recordChanges)
        .where(gt(recordChanges.sequence, afterSequence))
        .groupBy(recordChanges.recordType, recordChanges.recordId)
        .orderBy(latestSequence)
        .limit(limit)
        .all();
    },
    findNewestChangePerRecordOfTypes: (recordTypes, beforeSequence, limit) => {
      const latestSequence = sql<number>`max(${recordChanges.sequence})`;
      return db
        .select({
          sequence: latestSequence,
          recordType: recordChanges.recordType,
          recordId: recordChanges.recordId,
        })
        .from(recordChanges)
        .where(inArray(recordChanges.recordType, [...recordTypes]))
        .groupBy(recordChanges.recordType, recordChanges.recordId)
        .having(beforeSequence === undefined ? undefined : lt(latestSequence, beforeSequence))
        .orderBy(desc(latestSequence))
        .limit(limit)
        .all();
    },
    findNewestSequence: () =>
      db
        .select({ newest: max(recordChanges.sequence) })
        .from(recordChanges)
        .get()?.newest ?? 0,
    findLatestReceivedAtOfChangesBefore: (sequence) =>
      db
        .select({ receivedAt: max(syncRequestLogs.receivedAt) })
        .from(syncWriteRecordChanges)
        .innerJoin(
          syncWriteReceipts,
          eq(syncWriteReceipts.id, syncWriteRecordChanges.syncWriteReceiptId),
        )
        .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
        .where(lt(syncWriteRecordChanges.recordChangeSequence, sequence))
        .get()?.receivedAt ?? undefined,
  };
};

// 端末だけの欄は NOT NULL で、変えるには控えの全行が参照する表を作り直すことになるので、決まった値で埋める
const toStoredClientState = (source: SyncPushSource): SyncClientState =>
  match(source)
    .with({ type: "device" }, ({ clientState }) => clientState)
    .with({ type: "plugin" }, ({ timeZone }) => ({
      deviceId: "plugin",
      timeZone,
      appVersion: "0",
      osVersion: "0",
      pendingWriteCount: 0,
      oldestPendingWriteAgeSeconds: undefined,
      pendingPhotoCount: 0,
    }))
    .exhaustive();

const insertRequestLog = (
  db: DrizzleSqliteDODatabase,
  {
    id,
    receivedAt,
    clientState,
  }: {
    id: string;
    receivedAt: Date;
    clientState: SyncClientState;
  },
): void => {
  db.insert(syncRequestLogs)
    .values({
      id,
      deviceId: clientState.deviceId,
      receivedAt,
      timeZone: clientState.timeZone,
      appVersion: clientState.appVersion,
      osVersion: clientState.osVersion,
      pendingWriteCount: clientState.pendingWriteCount,
      oldestPendingWriteAgeSeconds: clientState.oldestPendingWriteAgeSeconds ?? null,
      pendingPhotoCount: clientState.pendingPhotoCount,
    })
    .run();
};

const toOutcome = (row: {
  result: typeof syncWriteReceipts.$inferSelect.result;
  reason: typeof syncWriteRejections.$inferSelect.reason | null;
}): SyncWriteOutcome => {
  if (row.result !== "rejected") {
    return { result: row.result };
  }
  if (row.reason === null) {
    throw new Error("拒んだ書き込みに理由が無い");
  }
  return { result: "rejected", reason: row.reason };
};
