import { z } from "@hono/zod-openapi";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import type { MealEstimationStatusRecord } from "../domain/meal-estimation-status";

const mealEstimationStatusRecordSchema = z
  .object({
    mealId: z.string(),
    status: z.string().openapi({
      description:
        "写真を待っている（awaiting_photos）、推定中（estimating）、翌日に推定（deferred_to_next_day）、サブスクリプションを待っている（awaiting_subscription）、推定できた（estimated）、料理なし（no_dishes）、推定できなかった（failed）",
      example: "estimating",
    }),
    retry: z.string().optional().openapi({
      description:
        "推定のやり直し。値が増えても読めるよう文字列で持つ。status が estimating のときの retrying は、前の試みが失敗して自動か手動でやり直していること。status が failed のときの available は、retry_meal_estimation でやり直せること（写真が届かなかった食事と、料理のある食事には付かない）。ほかでは付かない",
      example: "retrying",
    }),
    retryableAt: z.number().int().optional().openapi({
      description:
        "短い時間に何度もやり直した食事を、またやり直せるようになる時刻。UNIX 時刻のミリ秒（UTC）。retry が available のときだけ付き、過ぎた時刻のこともある",
    }),
  })
  .openapi({
    description:
      "kind が meal_estimation_status の変更の record。recordId は食事の ID。食事が消えたら kind が meal_estimation_status_deletion で record が空の変更が届く",
  });

export const mealEstimationStatusHttpKind: HttpRecordKind<
  MealEstimationStatusRecord,
  never,
  typeof mealEstimationStatusRecordSchema
> = {
  writes: undefined,
  recordSchema: mealEstimationStatusRecordSchema,
  toRecord: ({ status, retry }, mealId) => ({
    mealId,
    status,
    ...(retry === undefined ? {} : { retry: retry.type }),
    ...(retry?.type === "available" && retry.retryableAt !== undefined
      ? { retryableAt: retry.retryableAt.getTime() }
      : {}),
  }),
};
