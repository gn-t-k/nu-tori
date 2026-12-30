import { z } from "zod";
import type { PluginToday } from "../domain/read-plugin-today";
import { describeLocalDateTime, toLocalDateTime } from "./to-local-date-time";

export const weightSchema = z.object({
  weightKilograms: z.number(),
  measuredAt: z.string().describe("測った現地の日時"),
});

export type WeightContent = z.infer<typeof weightSchema>;

export const toWeightContent = ({
  timeZone,
  latestWeight,
}: Pick<PluginToday, "timeZone" | "latestWeight">): WeightContent | null =>
  latestWeight === undefined
    ? null
    : {
        weightKilograms: latestWeight.weightKilograms,
        measuredAt: toLocalDateTime(latestWeight.measuredAt, timeZone),
      };

export const describeWeight = (weight: WeightContent | null): string =>
  weight === null
    ? "最後の体重: まだ記録が無い"
    : `最後の体重: ${weight.weightKilograms} kg（${describeLocalDateTime(weight.measuredAt)}）`;
