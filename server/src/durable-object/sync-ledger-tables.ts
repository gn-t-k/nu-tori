import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../domain/record-id";
import { recordTypes } from "../domain/record-types";
import { rejectionReasons } from "../domain/rejection-reason";
import { writeKinds } from "../domain/sync-ledger/write-kind";

const syncRequestLogs = sqliteTable(
  "sync_request_logs",
  {
    id: text("id").primaryKey(),
    deviceId: text("device_id").notNull(),
    receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
    timeZone: text("time_zone").notNull(),
    appVersion: text("app_version").notNull(),
    osVersion: text("os_version").notNull(),
    pendingWriteCount: integer("pending_write_count").notNull(),
    oldestPendingWriteAgeSeconds: integer("oldest_pending_write_age_seconds"),
    pendingPhotoCount: integer("pending_photo_count").notNull(),
  },
  (table) => [index("sync_request_logs_received_at").on(table.receivedAt)],
);

const syncPushLogs = sqliteTable("sync_push_logs", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncRequestLogs.id),
  isFinalBatch: integer("is_final_batch", { mode: "boolean" }).notNull(),
});

// プラグインから届いた書き込みの要求。この行のある要求は、親の行の device_id・app_version・os_version・pending_* が決まった値で、端末の値ではない
const syncPluginRequestLogs = sqliteTable("sync_plugin_request_logs", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncPushLogs.syncRequestLogId),
  oauthClientId: text("oauth_client_id").notNull(),
});

const syncPullLogs = sqliteTable("sync_pull_logs", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncRequestLogs.id),
  afterChangeSequence: integer("after_change_sequence").notNull(),
});

const syncWriteReceipts = sqliteTable(
  "sync_write_receipts",
  {
    id: text("id").primaryKey(),
    syncRequestLogId: text("sync_request_log_id")
      .notNull()
      .references(() => syncPushLogs.syncRequestLogId),
    positionInRequest: integer("position_in_request").notNull(),
    kind: text("kind", {
      enum: writeKinds,
    }).notNull(),
    recordType: text("record_type", { enum: recordTypes }).notNull(),
    recordId: text("record_id").$type<RecordId>().notNull(),
    result: text("result", {
      enum: ["applied", "ignored_duplicate", "ignored_tombstone", "kept_corrected", "rejected"],
    }).notNull(),
  },
  (table) => [
    uniqueIndex("sync_write_receipts_position").on(table.syncRequestLogId, table.positionInRequest),
    index("sync_write_receipts_record").on(table.recordType, table.recordId),
  ],
);

const syncWriteRejections = sqliteTable("sync_write_rejections", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncWriteReceipts.id),
  reason: text("reason", {
    enum: rejectionReasons,
  }).notNull(),
});

const recordChanges = sqliteTable("record_changes", {
  sequence: integer("sequence").primaryKey({ autoIncrement: true }),
  recordType: text("record_type", { enum: recordTypes }).notNull(),
  recordId: text("record_id").$type<RecordId>().notNull(),
});

const syncWriteRecordChanges = sqliteTable(
  "sync_write_record_changes",
  {
    recordChangeSequence: integer("record_change_sequence")
      .primaryKey()
      .references(() => recordChanges.sequence),
    syncWriteReceiptId: text("sync_write_receipt_id")
      .notNull()
      .references(() => syncWriteReceipts.id),
  },
  (table) => [uniqueIndex("sync_write_record_changes_receipt").on(table.syncWriteReceiptId)],
);

export const syncLedgerTables = {
  syncRequestLogs,
  syncPushLogs,
  syncPluginRequestLogs,
  syncPullLogs,
  syncWriteReceipts,
  syncWriteRejections,
  recordChanges,
  syncWriteRecordChanges,
};
