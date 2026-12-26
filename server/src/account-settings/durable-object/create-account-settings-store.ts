import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { AccountSettingsStore } from "../domain/account-settings-store";
import { accountSettingsTables } from "./account-settings-tables";

const { accountSettings, accountSettingChanges, mealFeedbackSettings, mealFeedbackSettingChanges } =
  accountSettingsTables;

export const createAccountSettingsStore = (db: DrizzleSqliteDODatabase): AccountSettingsStore => ({
  find: () => {
    const row = db
      .select({
        id: accountSettings.id,
        sendsUsageData: accountSettings.sendsUsageData,
        showsMealFeedback: mealFeedbackSettings.showsMealFeedback,
      })
      .from(accountSettings)
      .leftJoin(
        mealFeedbackSettings,
        eq(mealFeedbackSettings.accountSettingsId, accountSettings.id),
      )
      .get();
    return row === undefined
      ? undefined
      : { ...row, showsMealFeedback: row.showsMealFeedback ?? undefined };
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
});
