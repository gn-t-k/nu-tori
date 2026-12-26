import { generateRecordId } from "../../../domain/record-id";

export const updateMealFeedbackSettingWrite = (
  showsMealFeedback: boolean,
  overrides: { accountSettingsId?: string } = {},
) => ({
  id: generateRecordId(),
  type: "update_meal_feedback_setting" as const,
  accountSettings: { id: overrides.accountSettingsId ?? generateRecordId(), showsMealFeedback },
});
