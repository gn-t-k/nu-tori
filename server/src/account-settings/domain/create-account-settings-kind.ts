import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { AccountSettings } from "./account-settings";
import type { AccountSettingsStore } from "./account-settings-store";
import type { AccountSettingsWrite } from "./account-settings-write";

export const createAccountSettingsKind = (
  store: AccountSettingsStore,
): RecordKind<"account_settings", AccountSettingsWrite, AccountSettings> => ({
  name: "account_settings",
  writes: {
    isWrite: (write): write is AccountSettingsWrite => write.type === "update_account_settings",
    decide: ({ accountSettings }) => {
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
    },
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: () => {
    const current = store.find();
    return current === undefined ? { status: "absent" } : { status: "value", value: current };
  },
});
