import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";

const accountSettings = sqliteTable("account_settings", {
  id: text("id").$type<RecordId>().primaryKey(),
  sendsUsageData: integer("sends_usage_data", { mode: "boolean" }).notNull(),
});

const accountSettingChanges = sqliteTable("account_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  sendsUsageData: integer("sends_usage_data", { mode: "boolean" }).notNull(),
});

const mealFeedbackSettings = sqliteTable("meal_feedback_settings", {
  accountSettingsId: text("account_settings_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => accountSettings.id),
  showsMealFeedback: integer("shows_meal_feedback", { mode: "boolean" }).notNull(),
});

const mealFeedbackSettingChanges = sqliteTable("meal_feedback_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  showsMealFeedback: integer("shows_meal_feedback", { mode: "boolean" }).notNull(),
});

export const accountSettingsTables = {
  accountSettings,
  accountSettingChanges,
  mealFeedbackSettings,
  mealFeedbackSettingChanges,
};
