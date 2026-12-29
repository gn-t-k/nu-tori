import { generateRecordId } from "../../../domain/record-id";

export const updateMealReminderSettingWrite = (
  remindsMeals: boolean,
  overrides: { accountSettingsId?: string } = {},
) => ({
  id: generateRecordId(),
  type: "update_meal_reminder_setting" as const,
  accountSettings: { id: overrides.accountSettingsId ?? generateRecordId(), remindsMeals },
});
