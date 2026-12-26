import type { UsageEvent } from "../../domain/usage-event";
import type { AccountSettingsStore } from "./account-settings-store";
import { sendsUsageDataByDefault } from "./sends-usage-data-by-default";

export const selectSendableUsageEvents = (
  accountSettings: AccountSettingsStore,
  events: readonly UsageEvent[],
): readonly UsageEvent[] =>
  (accountSettings.find()?.sendsUsageData ?? sendsUsageDataByDefault) ? events : [];
