import { z } from "@hono/zod-openapi";
import { parseMinuteOfDay } from "../../domain/parse-minute-of-day";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { mainMealSlots, type MainMealSlot } from "../../meal/domain/meal-slot";
import type { UsualMealTimes } from "../domain/usual-meal-times";

const minuteOfDaySchema = z.number().int().min(0).max(1440);

const usualMealTimesRecordSchema = z
  .object({
    times: z.array(
      z.object({
        slot: z.enum(["breakfast", "lunch", "dinner"]),
        minuteOfDay: minuteOfDaySchema.openapi({
          description: "いつも食べ始める時刻。その日の何分目（5 分単位）。例: 12:15 は 735",
          example: 735,
        }),
        slotStartMinuteOfDay: minuteOfDaySchema.openapi({
          description: "この食事に数える時間帯の始まり。その日の何分目",
          example: 630,
        }),
        slotEndMinuteOfDay: minuteOfDaySchema.openapi({
          description: "この食事に数える時間帯の終わり。この時刻は含まない。その日の何分目",
          example: 900,
        }),
      }),
    ),
  })
  .openapi({
    description:
      "kind が usual_meal_times の変更の record。アカウントに1つで、朝・昼・夜のうち学べたものだけが早い順に並ぶ。1つも学べていないと、kind が usual_meal_times_absence で record が空の変更が届く",
  });

export const usualMealTimesHttpKind: HttpRecordKind<
  UsualMealTimes,
  never,
  typeof usualMealTimesRecordSchema
> = {
  writes: undefined,
  recordSchema: usualMealTimesRecordSchema,
  toRecord: ({ times }) => ({
    times: times.flatMap(({ slot, minuteOfDay }) =>
      mainMealSlots
        .filter((mainMealSlot) => mainMealSlot.slot === slot)
        .map(({ startsAt, endsAt }) => ({
          slot: wireSlots[slot],
          minuteOfDay,
          slotStartMinuteOfDay: parseMinuteOfDay(startsAt),
          slotEndMinuteOfDay: parseMinuteOfDay(endsAt),
        })),
    ),
  }),
};

const wireSlots = {
  朝: "breakfast",
  昼: "lunch",
  夜: "dinner",
} as const satisfies Record<MainMealSlot, string>;
