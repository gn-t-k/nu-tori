import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";

const meals = sqliteTable(
  "meals",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    eatenAt: integer("eaten_at", { mode: "timestamp_ms" }).notNull(),
    // IANA 名でなく時差で持つ理由は #188 の Schema changes
    eatenAtUtcOffsetSeconds: integer("eaten_at_utc_offset_seconds").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp_ms" }).notNull(),
    sentTimeZone: text("sent_time_zone").notNull(),
    entryMethod: text("entry_method", {
      enum: ["captured", "picked", "written", "usual_dish"],
    }).notNull(),
  },
  (table) => [index("meals_eaten_at").on(table.eatenAt)],
);

const mealCaptions = sqliteTable("meal_captions", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => meals.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
});

const mealDeletions = sqliteTable("meal_deletions", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

const mealEatenAtCorrections = sqliteTable(
  "meal_eaten_at_corrections",
  {
    syncWriteReceiptId: text("sync_write_receipt_id")
      .primaryKey()
      .references(() => syncLedgerTables.syncWriteReceipts.id),
    eatenAt: integer("eaten_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("meal_eaten_at_corrections_eaten_at").on(table.eatenAt)],
);

export const mealTables = {
  meals,
  mealCaptions,
  mealEatenAtCorrections,
  mealDeletions,
};
