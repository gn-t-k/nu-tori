import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";

const replyRequests = sqliteTable(
  "reply_requests",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    sentTextId: text("sent_text_id")
      .$type<RecordId>()
      .notNull()
      .references(() => sentTextTables.sentTexts.id),
    countedOn: text("counted_on").notNull(),
  },
  (table) => [
    index("reply_requests_sent_text_id").on(table.sentTextId),
    index("reply_requests_counted_on").on(table.countedOn),
  ],
);

const classificationReplyRequests = sqliteTable("classification_reply_requests", {
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyRequests.id),
});

const resendReplyRequests = sqliteTable("resend_reply_requests", {
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyRequests.id),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .unique()
    .references(() => sentTextTables.sentTextResends.syncWriteReceiptId),
});

const conversationResendReplyRequests = sqliteTable("conversation_resend_reply_requests", {
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyRequests.id),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .unique()
    .references(() => sentTextTables.sentTextConversationResends.syncWriteReceiptId),
});

const replyRequestHalts = sqliteTable("reply_request_halts", {
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyRequests.id),
  haltedAt: integer("halted_at", { mode: "timestamp_ms" }).notNull(),
});

// サブスクリプション切れの止め（#647）。買っても再開しない
const replyRequestSubscriptionHalts = sqliteTable("reply_request_subscription_halts", {
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyRequests.id),
  haltedAt: integer("halted_at", { mode: "timestamp_ms" }).notNull(),
});

const replyGenerations = sqliteTable("reply_generations", {
  id: text("id").$type<RecordId>().primaryKey(),
  replyRequestId: text("reply_request_id")
    .$type<RecordId>()
    .notNull()
    .unique()
    .references(() => replyRequests.id),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
});

const replyGenerationAttempts = sqliteTable(
  "reply_generation_attempts",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    replyGenerationId: text("reply_generation_id")
      .$type<RecordId>()
      .notNull()
      .references(() => replyGenerations.id),
    attemptedAt: integer("attempted_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("reply_generation_attempts_reply_generation_id").on(
      table.replyGenerationId,
      table.attemptedAt,
    ),
  ],
);

const replyGenerationAttemptResults = sqliteTable("reply_generation_attempt_results", {
  replyGenerationAttemptId: text("reply_generation_attempt_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyGenerationAttempts.id),
  endedAt: integer("ended_at", { mode: "timestamp_ms" }).notNull(),
  result: text("result", {
    enum: ["succeeded", "provider_error", "timed_out", "bad_request", "invalid_response"],
  }).notNull(),
});

// 提供元が返したエラーの種類。提供元の文字列なので enum にしない
const replyGenerationAttemptErrors = sqliteTable("reply_generation_attempt_errors", {
  replyGenerationAttemptId: text("reply_generation_attempt_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyGenerationAttemptResults.replyGenerationAttemptId),
  errorType: text("error_type").notNull(),
});

const replyGenerationAbandonments = sqliteTable("reply_generation_abandonments", {
  replyGenerationId: text("reply_generation_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyGenerations.id),
  abandonedAt: integer("abandoned_at", { mode: "timestamp_ms" }).notNull(),
});

export const replyTables = {
  replyRequests,
  classificationReplyRequests,
  resendReplyRequests,
  conversationResendReplyRequests,
  replyRequestHalts,
  replyRequestSubscriptionHalts,
  replyGenerations,
  replyGenerationAttempts,
  replyGenerationAttemptResults,
  replyGenerationAttemptErrors,
  replyGenerationAbandonments,
};
