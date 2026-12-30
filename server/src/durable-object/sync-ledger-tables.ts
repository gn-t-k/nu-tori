import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../domain/record-id";
import { recordTypes } from "../domain/record-types";
import { rejectionReasons } from "../domain/rejection-reason";
import { writeKinds } from "../domain/sync-ledger/write-kind";

const syncRequestLogs = sqliteTable(
  "sync_request_logs",
  {
    id: text("id").primaryKey(),
    receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
    // ここから下は、1つ前の版のコードのためにだけ書く。読むのは子の表から。次の移行で落とす（#1513）
    deviceId: text("device_id").notNull(),
    timeZone: text("time_zone").notNull(),
    appVersion: text("app_version").notNull(),
    osVersion: text("os_version").notNull(),
    pendingWriteCount: integer("pending_write_count").notNull(),
    oldestPendingWriteAgeSeconds: integer("oldest_pending_write_age_seconds"),
    pendingPhotoCount: integer("pending_photo_count").notNull(),
  },
  (table) => [index("sync_request_logs_received_at").on(table.receivedAt)],
);

const syncDeviceRequestLogs = sqliteTable("sync_device_request_logs", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncRequestLogs.id),
  deviceId: text("device_id").notNull(),
  appVersion: text("app_version").notNull(),
  osVersion: text("os_version").notNull(),
  pendingWriteCount: integer("pending_write_count").notNull(),
  oldestPendingWriteAgeSeconds: integer("oldest_pending_write_age_seconds"),
  pendingPhotoCount: integer("pending_photo_count").notNull(),
});

const syncRequestTimeZones = sqliteTable("sync_request_time_zones", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncRequestLogs.id),
  timeZone: text("time_zone").notNull(),
});

const syncPushLogs = sqliteTable("sync_push_logs", {
  syncRequestLogId: text("sync_request_log_id")
    .primaryKey()
    .references(() => syncRequestLogs.id),
  isFinalBatch: integer("is_final_batch", { mode: "boolean" }).notNull(),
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
  syncDeviceRequestLogs,
  syncRequestTimeZones,
  syncPushLogs,
  syncPullLogs,
  syncWriteReceipts,
  syncWriteRejections,
  recordChanges,
  syncWriteRecordChanges,
};
