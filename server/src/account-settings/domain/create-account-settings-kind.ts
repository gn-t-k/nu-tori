import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { UsageEvent } from "../../domain/usage-event";
import type { AccountSettings } from "./account-settings";
import type { AccountSettingsStore } from "./account-settings-store";
import type { AccountSettingsWrite } from "./account-settings-write";
import { type AccountSettingsToggle, changeToggle } from "./change-toggle";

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
        .with(
          { type: "update_meal_feedback_setting" },
          ({ accountSettings: { id, showsMealFeedback } }) =>
            decideToggle(store, {
              idWhenAbsent: id,
              name: "showsMealFeedback",
              value: showsMealFeedback,
            }),
        )
        .with(
          { type: "update_personal_note_reading_setting" },
          ({ accountSettings: { id, remembersFromConversation } }) =>
            decideToggle(store, {
              idWhenAbsent: id,
              name: "remembersFromConversation",
              value: remembersFromConversation,
            }),
        )
        .with(
          { type: "update_health_condition_note_setting" },
          ({ accountSettings: { id, remembersHealthConditions } }) =>
            decideToggle(store, {
              idWhenAbsent: id,
              name: "remembersHealthConditions",
              value: remembersHealthConditions,
            }),
        )
        .with(
          { type: "update_meal_reminder_setting" },
          ({ accountSettings: { id, remindsMeals } }) =>
            decideToggle(store, { idWhenAbsent: id, name: "remindsMeals", value: remindsMeals }),
        )
        .with(
          { type: "update_weight_reminder_setting" },
          ({ accountSettings: { id, remindsWeight } }) =>
            decideToggle(store, { idWhenAbsent: id, name: "remindsWeight", value: remindsWeight }),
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

const decideToggle = (
  store: AccountSettingsStore,
  toggle: { idWhenAbsent: RecordId; name: AccountSettingsToggle; value: boolean },
): WriteDecision => {
  const { idWhenAbsent, name, value } = toggle;
  const current = store.find();
  const recordId = current?.id ?? idWhenAbsent;
  if (current?.[name] === value) {
    return { result: "unchanged", writeKind: "update", recordId };
  }
  return {
    result: "applied",
    writeKind: "update",
    recordId,
    addedChanges: [],
    usageEvents: computeToggleEvents(name, value, current?.[name]),
    commit: (receiptId) => {
      changeToggle(store, { ...toggle, receiptId });
    },
  };
};

const computeToggleEvents = (
  name: AccountSettingsToggle,
  value: boolean,
  previousValue: boolean | undefined,
): UsageEvent[] =>
  match(name)
    .returnType<UsageEvent[]>()
    .with("showsMealFeedback", () => [
      {
        name: "meal_feedback_setting_changed",
        showsMealFeedback: value,
        wasAnswered: previousValue !== undefined,
      },
    ])
    .with("remindsMeals", () => [{ name: "meal_reminder_setting_changed", remindsMeals: value }])
    .with("remindsWeight", () => [
      { name: "weight_reminder_setting_changed", remindsWeight: value },
    ])
    .with("remembersFromConversation", "remembersHealthConditions", () => [])
    .exhaustive();
