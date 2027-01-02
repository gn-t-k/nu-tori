import { z } from "zod";
import { describeGuideGap, judgeAgainstGuide } from "../../day-situation/domain";
import type { PluginToday } from "../domain/read-plugin-today";
import {
  describeNutrition,
  guideStandingsSchema,
  nutritionSchema,
  toGuideStandingsContent,
  toMainNutrition,
  toNutritionContent,
} from "./nutrition-content";
import { toLocalDateTime } from "./to-local-date-time";

export const dayTotalsSchema = z.object({
  now: z.string().describe("使う人の現地の今の日時"),
  timeZone: z.string(),
  total: nutritionSchema
    .nullable()
    .describe("今日の合計。栄養の分からない食事（推定中など）が混じると null"),
  dailyGuide: nutritionSchema.nullable().describe("1日の目安。目標を決めていないと null"),
  remaining: nutritionSchema.nullable().describe("目安から合計を引いた差。目安か合計が無いと null"),
  standing: guideStandingsSchema
    .nullable()
    .describe(
      "今日の合計を目安と比べた判定。below は届いていない、met は目安どおり、over は超えた。remaining が負でも、met なら超えたと伝えない。目安か合計が無いと null",
    ),
});

export type DayTotals = z.infer<typeof dayTotalsSchema>;

export const toDayTotals = (
  { timeZone, total, guide, remaining }: PluginToday,
  now: Date,
): DayTotals => ({
  now: toLocalDateTime(now, timeZone),
  timeZone,
  total: toNutritionContent(total),
  dailyGuide: toNutritionContent(guide),
  remaining: toNutritionContent(remaining),
  standing:
    total === undefined || guide === undefined
      ? null
      : toGuideStandingsContent(judgeAgainstGuide({ eaten: total, guide })),
});

export const describeDayTotals = ({ now, total, dailyGuide }: DayTotals): string =>
  [
    `今日（${now.slice(0, "YYYY-MM-DD".length)}）の合計: ${
      total === null
        ? "栄養の分からない食事（推定中など）があるので、まだ出せない"
        : describeNutrition(total)
    }`,
    `1日の目安: ${
      dailyGuide === null
        ? "まだ無い（目標を始める日から出る。目標が無ければ、propose_goals で案を出せる）"
        : describeNutrition(dailyGuide)
    }`,
    ...(total === null || dailyGuide === null
      ? []
      : [
          `目安との差: ${describeGuideGap({ eaten: toMainNutrition(total), guide: toMainNutrition(dailyGuide) })}`,
        ]),
  ].join("\n");
