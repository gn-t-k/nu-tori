import { z } from "@hono/zod-openapi";
import { acceptedTimestampRange } from "../../domain/accepted-timestamp-range";

export const timestampSchema = z
  .number()
  .int()
  .min(acceptedTimestampRange.minimum)
  .max(acceptedTimestampRange.maximum)
  .openapi({ description: "UNIX 時刻のミリ秒（UTC）" });
