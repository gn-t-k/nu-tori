import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import type { AccountSettings } from "./account-settings";
import type { AccountSettingsStore } from "./account-settings-store";
import { sendsUsageDataByDefault } from "./sends-usage-data-by-default";

export type AccountSettingsToggle = Exclude<keyof AccountSettings, "id" | "sendsUsageData">;

export const changeToggle = (
  store: AccountSettingsStore,
  {
    idWhenAbsent,
    name,
    value,
    receiptId,
  }: {
    idWhenAbsent: RecordId;
    name: AccountSettingsToggle;
    value: boolean;
    receiptId: WriteReceiptId;
  },
): RecordId => {
  const current = store.find();
  if (current === undefined) {
    store.insert({ id: idWhenAbsent, sendsUsageData: sendsUsageDataByDefault });
  }
  const id = current?.id ?? idWhenAbsent;
  match(name)
    .with("showsMealFeedback", () => {
      store.saveMealFeedbackSetting({ id, showsMealFeedback: value });
      store.insertMealFeedbackSettingChange({ receiptId, showsMealFeedback: value });
    })
    .with("remembersFromConversation", () => {
      store.savePersonalNoteReadingSetting({ id, remembersFromConversation: value });
      store.insertPersonalNoteReadingSettingChange({ receiptId, remembersFromConversation: value });
    })
    .with("remembersHealthConditions", () => {
      store.saveHealthConditionNoteSetting({ id, remembersHealthConditions: value });
      store.insertHealthConditionNoteSettingChange({ receiptId, remembersHealthConditions: value });
    })
    .with("remindsMeals", () => {
      store.saveMealReminderSetting({ id, remindsMeals: value });
      store.insertMealReminderSettingChange({ receiptId, remindsMeals: value });
    })
    .with("remindsWeight", () => {
      store.saveWeightReminderSetting({ id, remindsWeight: value });
      store.insertWeightReminderSettingChange({ receiptId, remindsWeight: value });
    })
    .exhaustive();
  return id;
};
