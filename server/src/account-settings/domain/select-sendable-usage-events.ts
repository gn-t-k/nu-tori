import type { UsageEvent } from "../../domain/usage-event";
import type { AccountSettingsStore } from "./account-settings-store";

export const selectSendableUsageEvents = (
  accountSettings: AccountSettingsStore,
  events: readonly UsageEvent[],
): readonly UsageEvent[] => ((accountSettings.find()?.sendsUsageData ?? true) ? events : []);
