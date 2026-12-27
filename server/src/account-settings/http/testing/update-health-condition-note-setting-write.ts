import { generateRecordId } from "../../../domain/record-id";

export const updateHealthConditionNoteSettingWrite = (
  remembersHealthConditions: boolean,
  overrides: { accountSettingsId?: string } = {},
) => ({
  id: generateRecordId(),
  type: "update_health_condition_note_setting" as const,
  accountSettings: {
    id: overrides.accountSettingsId ?? generateRecordId(),
    remembersHealthConditions,
  },
});
