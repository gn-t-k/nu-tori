import type { UsageEvent } from "../../domain/usage-event";
import type { AccountSettingsStore } from "./account-settings-store";

export const selectSendableUsageEvents = (
  accountSettings: AccountSettingsStore,
  events: readonly UsageEvent[],
): readonly UsageEvent[] =>
  events.length > 0 && (accountSettings.find()?.sendsUsageData ?? true) ? events : [];
