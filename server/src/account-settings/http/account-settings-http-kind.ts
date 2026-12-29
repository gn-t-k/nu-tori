import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { AccountSettings } from "../domain/account-settings";

const accountSettingsRecordSchema = z
  .object({
    id: z.string(),
    sendsUsageData: z.boolean(),
    showsMealFeedback: z.boolean().optional().openapi({
      description: "食事のあとにフィードバックを出すか。まだ答えていなければ無い",
    }),
    remembersFromConversation: z.boolean().optional().openapi({
      description:
        "会話から事情や好みを覚えるか。一度も変えていなければ欄が無く、覚えるものとして扱う",
    }),
    remembersHealthConditions: z.boolean().optional().openapi({
      description:
        "会話に出た病名・薬・妊娠・授乳も、聞いてから覚えるか。問いに「覚えない」と答えると false になる。一度も決まっていなければ欄が無く、覚えるものとして扱う",
    }),
    remindsMeals: z.boolean().optional().openapi({
      description:
        "食事の記録忘れを通知するか。一度も変えていなければ欄が無く、通知するものとして扱う",
    }),
    remindsWeight: z.boolean().optional().openapi({
      description:
        "体重の記録忘れを通知するか。一度も変えていなければ欄が無く、通知するものとして扱う",
    }),
  })
  .openapi({
    description: "kind が account_settings の変更の record。アカウントに1つで、削除の印は無い",
  });

const accountSettingsIdSchema = recordIdSchema.meta({
  description:
    "端末で振ったアカウントの設定の ID。アカウント ID から名前空間を分けた UUID v5 で出す。サーバーは ID では探さず、アカウントに1件の記録として持つ",
});

const updateAccountSettingsWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_account_settings"),
    accountSettings: z.object({ id: accountSettingsIdSchema, sendsUsageData: z.boolean() }),
  })
  .openapi("UpdateAccountSettingsWrite");

const updateMealFeedbackSettingWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_meal_feedback_setting"),
    accountSettings: z.object({ id: accountSettingsIdSchema, showsMealFeedback: z.boolean() }),
  })
  .openapi("UpdateMealFeedbackSettingWrite");

const updatePersonalNoteReadingSettingWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_personal_note_reading_setting"),
    accountSettings: z.object({
      id: accountSettingsIdSchema,
      remembersFromConversation: z.boolean(),
    }),
  })
  .openapi("UpdatePersonalNoteReadingSettingWrite");

const updateHealthConditionNoteSettingWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_health_condition_note_setting"),
    accountSettings: z.object({
      id: accountSettingsIdSchema,
      remembersHealthConditions: z.boolean(),
    }),
  })
  .openapi("UpdateHealthConditionNoteSettingWrite");

const updateMealReminderSettingWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_meal_reminder_setting"),
    accountSettings: z.object({ id: accountSettingsIdSchema, remindsMeals: z.boolean() }),
  })
  .openapi("UpdateMealReminderSettingWrite");

const updateWeightReminderSettingWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_weight_reminder_setting"),
    accountSettings: z.object({ id: accountSettingsIdSchema, remindsWeight: z.boolean() }),
  })
  .openapi("UpdateWeightReminderSettingWrite");

const accountSettingsWriteSchemas = [
  updateAccountSettingsWriteSchema,
  updateMealFeedbackSettingWriteSchema,
  updatePersonalNoteReadingSettingWriteSchema,
  updateHealthConditionNoteSettingWriteSchema,
  updateMealReminderSettingWriteSchema,
  updateWeightReminderSettingWriteSchema,
] as const;

export const accountSettingsHttpKind: HttpRecordKind<
  AccountSettings,
  (typeof accountSettingsWriteSchemas)[number],
  typeof accountSettingsRecordSchema
> = {
  writes: {
    schemas: accountSettingsWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with({ type: "update_account_settings" }, ({ id, type, accountSettings }) => ({
          id,
          type,
          accountSettings: {
            id: accountSettings.id,
            sendsUsageData: accountSettings.sendsUsageData,
          },
        }))
        .with({ type: "update_meal_feedback_setting" }, ({ id, type, accountSettings }) => ({
          id,
          type,
          accountSettings: {
            id: accountSettings.id,
            showsMealFeedback: accountSettings.showsMealFeedback,
          },
        }))
        .with(
          { type: "update_personal_note_reading_setting" },
          ({ id, type, accountSettings }) => ({
            id,
            type,
            accountSettings: {
              id: accountSettings.id,
              remembersFromConversation: accountSettings.remembersFromConversation,
            },
          }),
        )
        .with(
          { type: "update_health_condition_note_setting" },
          ({ id, type, accountSettings }) => ({
            id,
            type,
            accountSettings: {
              id: accountSettings.id,
              remembersHealthConditions: accountSettings.remembersHealthConditions,
            },
          }),
        )
        .with({ type: "update_meal_reminder_setting" }, ({ id, type, accountSettings }) => ({
          id,
          type,
          accountSettings: {
            id: accountSettings.id,
            remindsMeals: accountSettings.remindsMeals,
          },
        }))
        .with({ type: "update_weight_reminder_setting" }, ({ id, type, accountSettings }) => ({
          id,
          type,
          accountSettings: {
            id: accountSettings.id,
            remindsWeight: accountSettings.remindsWeight,
          },
        }))
        .exhaustive(),
  },
  recordSchema: accountSettingsRecordSchema,
  toRecord: ({
    id,
    sendsUsageData,
    showsMealFeedback,
    remembersFromConversation,
    remembersHealthConditions,
    remindsMeals,
    remindsWeight,
  }) => ({
    id,
    sendsUsageData,
    showsMealFeedback,
    remembersFromConversation,
    remembersHealthConditions,
    remindsMeals,
    remindsWeight,
  }),
};
