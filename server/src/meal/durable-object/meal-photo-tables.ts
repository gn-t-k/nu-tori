import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { mealTables } from "./meal-tables";

const mealPhotos = sqliteTable(
  "meal_photos",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    mealId: text("meal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => mealTables.meals.id),
    positionInMeal: integer("position_in_meal").notNull(),
  },
  (table) => [uniqueIndex("meal_photos_position").on(table.mealId, table.positionInMeal)],
);

const mealPhotoFileReceipts = sqliteTable("meal_photo_file_receipts", {
  mealPhotoId: text("meal_photo_id").$type<RecordId>().primaryKey(),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
});

const mealPhotoFileDeletions = sqliteTable("meal_photo_file_deletions", {
  mealPhotoId: text("meal_photo_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealPhotoFileReceipts.mealPhotoId),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }).notNull(),
});

const mealPhotoDeletions = sqliteTable("meal_photo_deletions", {
  mealPhotoId: text("meal_photo_id").$type<RecordId>().primaryKey(),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

const mealPhotoWaitExpirations = sqliteTable("meal_photo_wait_expirations", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealTables.meals.id, { onDelete: "cascade" }),
});

export const mealPhotoTables = {
  mealPhotos,
  mealPhotoFileReceipts,
  mealPhotoFileDeletions,
  mealPhotoDeletions,
  mealPhotoWaitExpirations,
};
