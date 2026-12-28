import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { mealTables } from "../../meal/durable-object/meal-tables";

const sentTexts = sqliteTable(
  "sent_texts",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    body: text("body").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
    sentTimeZone: text("sent_time_zone").notNull(),
  },
  (table) => [index("sent_texts_sent_at").on(table.sentAt)],
);

const mealCorrectionRequests = sqliteTable("meal_correction_requests", {
  sentTextId: text("sent_text_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => sentTexts.id),
});

const sentTextClassifications = sqliteTable("sent_text_classifications", {
  sentTextId: text("sent_text_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => sentTexts.id),
  classifiedAt: integer("classified_at", { mode: "timestamp_ms" }).notNull(),
  result: text("result", { enum: ["meal", "conversation"] }).notNull(),
});

const sentTextClassificationCalls = sqliteTable(
  "sent_text_classification_calls",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    sentTextId: text("sent_text_id")
      .$type<RecordId>()
      .notNull()
      .references(() => sentTexts.id),
    calledAt: integer("called_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("sent_text_classification_calls_called_at").on(table.calledAt)],
);

const sentTextConversationResends = sqliteTable("sent_text_conversation_resends", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

const sentTextResends = sqliteTable("sent_text_resends", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

const conversationResendMealDeletions = sqliteTable("conversation_resend_meal_deletions", {
  mealId: text("meal_id").$type<RecordId>().primaryKey(),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .references(() => sentTextConversationResends.syncWriteReceiptId),
});

const sentTextMeals = sqliteTable(
  "sent_text_meals",
  {
    mealId: text("meal_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => mealTables.meals.id, { onDelete: "cascade" }),
    sentTextId: text("sent_text_id")
      .$type<RecordId>()
      .notNull()
      .references(() => sentTexts.id),
  },
  (table) => [index("sent_text_meals_sent_text_id").on(table.sentTextId)],
);

const estimationCreatedMeals = sqliteTable("estimation_created_meals", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => sentTextMeals.mealId, { onDelete: "cascade" }),
  estimationId: text("estimation_id")
    .notNull()
    .references(() => estimationTables.estimations.id),
});

const mealEatenAtEstimations = sqliteTable(
  "meal_eaten_at_estimations",
  {
    mealId: text("meal_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => sentTextMeals.mealId, { onDelete: "cascade" }),
    estimationId: text("estimation_id")
      .notNull()
      .references(() => estimationTables.estimations.id),
    eatenAt: integer("eaten_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("meal_eaten_at_estimations_eaten_at").on(table.eatenAt)],
);

export const sentTextTables = {
  sentTexts,
  mealCorrectionRequests,
  sentTextClassifications,
  sentTextClassificationCalls,
  sentTextConversationResends,
  sentTextResends,
  conversationResendMealDeletions,
  sentTextMeals,
  estimationCreatedMeals,
  mealEatenAtEstimations,
};
