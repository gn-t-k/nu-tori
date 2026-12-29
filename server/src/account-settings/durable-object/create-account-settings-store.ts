import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { AccountSettingsStore } from "../domain/account-settings-store";
import { accountSettingsTables } from "./account-settings-tables";

const {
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
} = accountSettingsTables;

export const createAccountSettingsStore = (db: DrizzleSqliteDODatabase): AccountSettingsStore => ({
  find: () => {
    const row = db
      .select({
        id: accountSettings.id,
        sendsUsageData: accountSettings.sendsUsageData,
        showsMealFeedback: mealFeedbackSettings.showsMealFeedback,
        remembersFromConversation: personalNoteReadingSettings.remembersFromConversation,
        remembersHealthConditions: healthConditionNoteSettings.remembersHealthConditions,
        remindsMeals: mealReminderSettings.remindsMeals,
        remindsWeight: weightReminderSettings.remindsWeight,
      })
      .from(accountSettings)
      .leftJoin(
        mealFeedbackSettings,
        eq(mealFeedbackSettings.accountSettingsId, accountSettings.id),
      )
      .leftJoin(
        personalNoteReadingSettings,
        eq(personalNoteReadingSettings.accountSettingsId, accountSettings.id),
      )
      .leftJoin(
        healthConditionNoteSettings,
        eq(healthConditionNoteSettings.accountSettingsId, accountSettings.id),
      )
      .leftJoin(
        mealReminderSettings,
        eq(mealReminderSettings.accountSettingsId, accountSettings.id),
      )
      .leftJoin(
        weightReminderSettings,
        eq(weightReminderSettings.accountSettingsId, accountSettings.id),
      )
      .get();
    return row === undefined
      ? undefined
      : {
          ...row,
          showsMealFeedback: row.showsMealFeedback ?? undefined,
          remembersFromConversation: row.remembersFromConversation ?? undefined,
          remembersHealthConditions: row.remembersHealthConditions ?? undefined,
          remindsMeals: row.remindsMeals ?? undefined,
          remindsWeight: row.remindsWeight ?? undefined,
        };
  },
  insert: ({ id, sendsUsageData }) => {
    db.insert(accountSettings).values({ id, sendsUsageData }).run();
  },
  update: (sendsUsageData) => {
    db.update(accountSettings).set({ sendsUsageData }).run();
  },
  insertChange: ({ receiptId, sendsUsageData }) => {
    db.insert(accountSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, sendsUsageData })
      .run();
  },
  saveMealFeedbackSetting: ({ id, showsMealFeedback }) => {
    db.insert(mealFeedbackSettings)
      .values({ accountSettingsId: id, showsMealFeedback })
      .onConflictDoUpdate({
        target: mealFeedbackSettings.accountSettingsId,
        set: { showsMealFeedback },
      })
      .run();
  },
  insertMealFeedbackSettingChange: ({ receiptId, showsMealFeedback }) => {
    db.insert(mealFeedbackSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, showsMealFeedback })
      .run();
  },
  savePersonalNoteReadingSetting: ({ id, remembersFromConversation }) => {
    db.insert(personalNoteReadingSettings)
      .values({ accountSettingsId: id, remembersFromConversation })
      .onConflictDoUpdate({
        target: personalNoteReadingSettings.accountSettingsId,
        set: { remembersFromConversation },
      })
      .run();
  },
  insertPersonalNoteReadingSettingChange: ({ receiptId, remembersFromConversation }) => {
    db.insert(personalNoteReadingSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, remembersFromConversation })
      .run();
  },
  saveHealthConditionNoteSetting: ({ id, remembersHealthConditions }) => {
    db.insert(healthConditionNoteSettings)
      .values({ accountSettingsId: id, remembersHealthConditions })
      .onConflictDoUpdate({
        target: healthConditionNoteSettings.accountSettingsId,
        set: { remembersHealthConditions },
      })
      .run();
  },
  insertHealthConditionNoteSettingChange: ({ receiptId, remembersHealthConditions }) => {
    db.insert(healthConditionNoteSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, remembersHealthConditions })
      .run();
  },
  saveMealReminderSetting: ({ id, remindsMeals }) => {
    db.insert(mealReminderSettings)
      .values({ accountSettingsId: id, remindsMeals })
      .onConflictDoUpdate({
        target: mealReminderSettings.accountSettingsId,
        set: { remindsMeals },
      })
      .run();
  },
  insertMealReminderSettingChange: ({ receiptId, remindsMeals }) => {
    db.insert(mealReminderSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, remindsMeals })
      .run();
  },
  saveWeightReminderSetting: ({ id, remindsWeight }) => {
    db.insert(weightReminderSettings)
      .values({ accountSettingsId: id, remindsWeight })
      .onConflictDoUpdate({
        target: weightReminderSettings.accountSettingsId,
        set: { remindsWeight },
      })
      .run();
  },
  insertWeightReminderSettingChange: ({ receiptId, remindsWeight }) => {
    db.insert(weightReminderSettingChanges)
      .values({ syncWriteReceiptId: receiptId.value, remindsWeight })
      .run();
  },
});
