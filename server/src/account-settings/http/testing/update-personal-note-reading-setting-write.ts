import { generateRecordId } from "../../../domain/record-id";

export const updatePersonalNoteReadingSettingWrite = (
  remembersFromConversation: boolean,
  overrides: { accountSettingsId?: string } = {},
) => ({
  id: generateRecordId(),
  type: "update_personal_note_reading_setting" as const,
  accountSettings: {
    id: overrides.accountSettingsId ?? generateRecordId(),
    remembersFromConversation,
  },
});
