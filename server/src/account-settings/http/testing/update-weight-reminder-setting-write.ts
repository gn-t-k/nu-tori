import { generateRecordId } from "../../../domain/record-id";

export const updateWeightReminderSettingWrite = (
  remindsWeight: boolean,
  overrides: { accountSettingsId?: string } = {},
) => ({
  id: generateRecordId(),
  type: "update_weight_reminder_setting" as const,
  accountSettings: { id: overrides.accountSettingsId ?? generateRecordId(), remindsWeight },
});
