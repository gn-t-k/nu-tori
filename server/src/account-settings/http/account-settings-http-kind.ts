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

const accountSettingsWriteSchemas = [
  updateAccountSettingsWriteSchema,
  updateMealFeedbackSettingWriteSchema,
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
        .exhaustive(),
  },
  recordSchema: accountSettingsRecordSchema,
  toRecord: ({ id, sendsUsageData, showsMealFeedback }) => ({
    id,
    sendsUsageData,
    showsMealFeedback,
  }),
};
