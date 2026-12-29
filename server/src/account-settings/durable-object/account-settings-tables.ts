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

const personalNoteReadingSettings = sqliteTable("personal_note_reading_settings", {
  accountSettingsId: text("account_settings_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => accountSettings.id),
  remembersFromConversation: integer("remembers_from_conversation", { mode: "boolean" }).notNull(),
});

const personalNoteReadingSettingChanges = sqliteTable("personal_note_reading_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  remembersFromConversation: integer("remembers_from_conversation", { mode: "boolean" }).notNull(),
});

const healthConditionNoteSettings = sqliteTable("health_condition_note_settings", {
  accountSettingsId: text("account_settings_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => accountSettings.id),
  remembersHealthConditions: integer("remembers_health_conditions", { mode: "boolean" }).notNull(),
});

const healthConditionNoteSettingChanges = sqliteTable("health_condition_note_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  remembersHealthConditions: integer("remembers_health_conditions", { mode: "boolean" }).notNull(),
});

const mealReminderSettings = sqliteTable("meal_reminder_settings", {
  accountSettingsId: text("account_settings_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => accountSettings.id),
  remindsMeals: integer("reminds_meals", { mode: "boolean" }).notNull(),
});

const mealReminderSettingChanges = sqliteTable("meal_reminder_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  remindsMeals: integer("reminds_meals", { mode: "boolean" }).notNull(),
});

const weightReminderSettings = sqliteTable("weight_reminder_settings", {
  accountSettingsId: text("account_settings_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => accountSettings.id),
  remindsWeight: integer("reminds_weight", { mode: "boolean" }).notNull(),
});

const weightReminderSettingChanges = sqliteTable("weight_reminder_setting_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  remindsWeight: integer("reminds_weight", { mode: "boolean" }).notNull(),
});

export const accountSettingsTables = {
  accountSettings,
  accountSettingChanges,
  mealFeedbackSettings,
  mealFeedbackSettingChanges,
  personalNoteReadingSettings,
  personalNoteReadingSettingChanges,
  healthConditionNoteSettings,
  healthConditionNoteSettingChanges,
  mealReminderSettings,
  mealReminderSettingChanges,
  weightReminderSettings,
  weightReminderSettingChanges,
};
