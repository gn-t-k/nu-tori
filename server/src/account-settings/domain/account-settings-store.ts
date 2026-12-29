import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { RecordId } from "../../domain/record-id";
import type { AccountSettings } from "./account-settings";

export type AccountSettingsStore = {
  find: () => AccountSettings | undefined;
  insert: (settings: Pick<AccountSettings, "id" | "sendsUsageData">) => void;
  update: (sendsUsageData: boolean) => void;
  insertChange: (change: { receiptId: WriteReceiptId; sendsUsageData: boolean }) => void;
  saveMealFeedbackSetting: (setting: { id: RecordId; showsMealFeedback: boolean }) => void;
  insertMealFeedbackSettingChange: (change: {
    receiptId: WriteReceiptId;
    showsMealFeedback: boolean;
  }) => void;
  savePersonalNoteReadingSetting: (setting: {
    id: RecordId;
    remembersFromConversation: boolean;
  }) => void;
  insertPersonalNoteReadingSettingChange: (change: {
    receiptId: WriteReceiptId;
    remembersFromConversation: boolean;
  }) => void;
  saveHealthConditionNoteSetting: (setting: {
    id: RecordId;
    remembersHealthConditions: boolean;
  }) => void;
  insertHealthConditionNoteSettingChange: (change: {
    receiptId: WriteReceiptId;
    remembersHealthConditions: boolean;
  }) => void;
  saveMealReminderSetting: (setting: { id: RecordId; remindsMeals: boolean }) => void;
  insertMealReminderSettingChange: (change: {
    receiptId: WriteReceiptId;
    remindsMeals: boolean;
  }) => void;
  saveWeightReminderSetting: (setting: { id: RecordId; remindsWeight: boolean }) => void;
  insertWeightReminderSettingChange: (change: {
    receiptId: WriteReceiptId;
    remindsWeight: boolean;
  }) => void;
};
