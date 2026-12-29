import { match } from "ts-pattern";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { AccountSettings } from "./account-settings";
import type { AccountSettingsStore } from "./account-settings-store";
import type { AccountSettingsWrite } from "./account-settings-write";
import { changeHealthConditionNoteSetting } from "./change-health-condition-note-setting";
import { sendsUsageDataByDefault } from "./sends-usage-data-by-default";

export const createAccountSettingsKind = (
  store: AccountSettingsStore,
): RecordKind<"account_settings", AccountSettingsWrite, AccountSettings> => ({
  name: "account_settings",
  writes: {
    isWrite: (write): write is AccountSettingsWrite =>
      write.type === "update_account_settings" ||
      write.type === "update_meal_feedback_setting" ||
      write.type === "update_personal_note_reading_setting" ||
      write.type === "update_health_condition_note_setting" ||
      write.type === "update_meal_reminder_setting" ||
      write.type === "update_weight_reminder_setting",
    decide: (write) =>
      match(write)
        .with({ type: "update_account_settings" }, ({ accountSettings }) =>
          decideUpdate(store, accountSettings),
        )
        .with({ type: "update_meal_feedback_setting" }, ({ accountSettings }) =>
          decideUpdateMealFeedbackSetting(store, accountSettings),
        )
        .with({ type: "update_personal_note_reading_setting" }, ({ accountSettings }) =>
          decideUpdatePersonalNoteReadingSetting(store, accountSettings),
        )
        .with({ type: "update_health_condition_note_setting" }, ({ accountSettings }) =>
          decideUpdateHealthConditionNoteSetting(store, accountSettings),
        )
        .with({ type: "update_meal_reminder_setting" }, ({ accountSettings }) =>
          decideUpdateMealReminderSetting(store, accountSettings),
        )
        .with({ type: "update_weight_reminder_setting" }, ({ accountSettings }) =>
          decideUpdateWeightReminderSetting(store, accountSettings),
        )
        .exhaustive(),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: () => {
    const current = store.find();
    return current === undefined ? { status: "absent" } : { status: "value", value: current };
  },
});

const decideUpdate = (
  store: AccountSettingsStore,
  accountSettings: Pick<AccountSettings, "id" | "sendsUsageData">,
): WriteDecision => {
  const current = store.find();
  return {
    result: "applied",
    writeKind: "update",
    recordId: current?.id ?? accountSettings.id,
    addedChanges: [],
    usageEvents: [],
    commit: (receiptId) => {
      if (current === undefined) {
        store.insert(accountSettings);
      } else {
        store.update(accountSettings.sendsUsageData);
      }
      store.insertChange({ receiptId, sendsUsageData: accountSettings.sendsUsageData });
    },
  };
};

const decideUpdateMealFeedbackSetting = (
  store: AccountSettingsStore,
  { id, showsMealFeedback }: { id: AccountSettings["id"]; showsMealFeedback: boolean },
): WriteDecision => {
  const current = store.find();
  const recordId = current?.id ?? id;
  if (current?.showsMealFeedback === showsMealFeedback) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: [
      {
        name: "meal_feedback_setting_changed",
        showsMealFeedback,
        wasAnswered: current?.showsMealFeedback !== undefined,
      },
    ],
    commit: (receiptId) => {
      if (current === undefined) {
        store.insert({ id, sendsUsageData: sendsUsageDataByDefault });
      }
      store.saveMealFeedbackSetting({ id: recordId, showsMealFeedback });
      store.insertMealFeedbackSettingChange({ receiptId, showsMealFeedback });
    },
  };
};

const decideUpdatePersonalNoteReadingSetting = (
  store: AccountSettingsStore,
  {
    id,
    remembersFromConversation,
  }: { id: AccountSettings["id"]; remembersFromConversation: boolean },
): WriteDecision => {
  const current = store.find();
  const recordId = current?.id ?? id;
  if (current?.remembersFromConversation === remembersFromConversation) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: [],
    commit: (receiptId) => {
      if (current === undefined) {
        store.insert({ id, sendsUsageData: sendsUsageDataByDefault });
      }
      store.savePersonalNoteReadingSetting({ id: recordId, remembersFromConversation });
      store.insertPersonalNoteReadingSettingChange({ receiptId, remembersFromConversation });
    },
  };
};

const decideUpdateHealthConditionNoteSetting = (
  store: AccountSettingsStore,
  {
    id,
    remembersHealthConditions,
  }: { id: AccountSettings["id"]; remembersHealthConditions: boolean },
): WriteDecision => {
  const current = store.find();
  const recordId = current?.id ?? id;
  if (current?.remembersHealthConditions === remembersHealthConditions) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: [],
    commit: (receiptId) => {
      changeHealthConditionNoteSetting(store, { id, remembersHealthConditions, receiptId });
    },
  };
};

const decideUpdateMealReminderSetting = (
  store: AccountSettingsStore,
  { id, remindsMeals }: { id: AccountSettings["id"]; remindsMeals: boolean },
): WriteDecision => {
  const current = store.find();
  const recordId = current?.id ?? id;
  if (current?.remindsMeals === remindsMeals) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: [{ name: "meal_reminder_setting_changed", remindsMeals }],
    commit: (receiptId) => {
      if (current === undefined) {
        store.insert({ id, sendsUsageData: sendsUsageDataByDefault });
      }
      store.saveMealReminderSetting({ id: recordId, remindsMeals });
      store.insertMealReminderSettingChange({ receiptId, remindsMeals });
    },
  };
};

const decideUpdateWeightReminderSetting = (
  store: AccountSettingsStore,
  { id, remindsWeight }: { id: AccountSettings["id"]; remindsWeight: boolean },
): WriteDecision => {
  const current = store.find();
  const recordId = current?.id ?? id;
  if (current?.remindsWeight === remindsWeight) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: [{ name: "weight_reminder_setting_changed", remindsWeight }],
    commit: (receiptId) => {
      if (current === undefined) {
        store.insert({ id, sendsUsageData: sendsUsageDataByDefault });
      }
      store.saveWeightReminderSetting({ id: recordId, remindsWeight });
      store.insertWeightReminderSettingChange({ receiptId, remindsWeight });
    },
  };
};
