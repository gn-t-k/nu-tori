import { z } from "@hono/zod-openapi";
import { recordIdSchema } from "../../domain/record-id";

export const createSyncClientStateSchema = (readCount: z.ZodType<number>) => {
  const maximumVersionLength = 32;
  // IANA のタイムゾーン名でいちばん長いものの 32 字に余裕を持たせる
  const maximumTimeZoneLength = 64;
  return z.object({
    deviceId: recordIdSchema,
    timeZone: z.string().min(1).max(maximumTimeZoneLength).openapi({
      description: "読めない名前でも、届いたまま控える",
      example: "Asia/Tokyo",
    }),
    appVersion: z.string().min(1).max(maximumVersionLength),
    osVersion: z.string().min(1).max(maximumVersionLength),
    pendingWriteCount: readCount,
    oldestPendingWriteAgeSeconds: readCount.optional().openapi({ param: { required: false } }),
    pendingPhotoCount: readCount,
  });
};
