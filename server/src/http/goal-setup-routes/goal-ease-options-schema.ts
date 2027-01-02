import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { Goal } from "../../goal/domain/goal";
import type { GoalEaseOptions } from "../../goal/domain/goal-ease";
import type { GoalRestStart } from "../../goal/domain/start-goal-rest";
import { goalRestLengths } from "../../goal/domain/goal-rest";
import { toChangeBody } from "../sync-routes/to-change-body";
import { dailyGuidePlanSchema } from "./daily-guide-plan-schema";
import { goalDecisionChangeSchema } from "./goal-decision-schema";
import { calendarDaySchema, goalSetupSituationSchema } from "./goal-setup-situation-schema";
import { weightChangeDirectionSchema } from "./weight-change-direction-schema";

export const goalEaseSituationSchema = goalSetupSituationSchema.pick({ timeZone: true });

const restDaysSchema = z.literal(goalRestLengths).openapi({
  description: "休む日数。始める日を含む",
  example: 7,
});

export const goalEaseOptionsSchema = z
  .object({
    startedOn: z.string().openapi({
      description:
        "計算に使った、休みか新しい目標が始まる日（YYYY-MM-DD）。端末の今のタイムゾーンでの今日。今日が今の目標の開始の日より前なら、今の目標の開始の日",
    }),
    currentGoal: z
      .object({
        direction: weightChangeDirectionSchema,
        targetWeightKg: z.number(),
        deadlineOn: z.string().openapi({ description: "今の期限（YYYY-MM-DD）" }),
        dailyGuide: dailyGuidePlanSchema,
      })
      .optional()
      .openapi({
        description:
          "見比べるための、今の目標の値。減量・増量の目標が進んでいて、休みの最中でないときだけ付く",
      }),
    rests: z
      .array(
        z
          .object({
            days: restDaysSchema,
            resumesOn: z.string().openapi({
              description: "今の1日の目安に戻る日（YYYY-MM-DD）",
            }),
            deadlineOn: z
              .string()
              .openapi({ description: "休んだ日数だけ延びた期限（YYYY-MM-DD）" }),
            dailyGuide: dailyGuidePlanSchema,
          })
          .openapi("GoalRestOption"),
      )
      .openapi({ description: "選べる休み。短い順。期限まで14日を切ると空" }),
    slowerPace: z
      .object({
        targetWeightKg: z.number(),
        deadlineOn: z.string().openapi({ description: "延ばした期限（YYYY-MM-DD）" }),
        dailyGuide: dailyGuidePlanSchema,
      })
      .optional()
      .openapi({
        description:
          "ペースをゆるめるときの目標。選べるときだけ付く。決めるときは、currentGoal の direction と合わせて、目標を決める要求に custom の choice と shown として渡す",
      }),
  })
  .openapi("GoalEaseOptions", {
    description: "きついときに選べるもの。選べるものが無ければ、startedOn と空の rests だけ",
  });

export const goalRestStartRequestSchema = goalEaseSituationSchema.extend({
  requestId: recordIdSchema.meta({
    description:
      "端末が振った要求の ID（UUID v4）。冪等の鍵。同じ ID の再送は、書かずに今の目標の記録を返す",
  }),
  startedOn: calendarDaySchema.openapi({
    description: "選べるものの応答で受け取った startedOn。サーバーが出し直した日と違えば、始めない",
  }),
  days: restDaysSchema,
  shown: z
    .object({
      deadlineOn: calendarDaySchema.openapi({ description: "見せていた、休んだあとの期限" }),
      dailyGuide: dailyGuidePlanSchema,
    })
    .openapi("GoalRestShownValues", {
      description: "端末が見せていた値。サーバーが計算し直した値と違えば、始めない",
    }),
});

export const goalRestStartSchema = z
  .discriminatedUnion("status", [
    z
      .object({
        status: z.literal("decided"),
        changes: z.array(goalDecisionChangeSchema).openapi({
          description: "休みを足した目標。端末はキャッシュに書く（同じ記録は同期でも届く）",
        }),
      })
      .openapi("DecidedGoalRestStart", { description: "始めた。同じ要求の ID の再送を含む" }),
    z
      .object({ status: z.literal("recalculated"), options: goalEaseOptionsSchema })
      .openapi("RecalculatedGoalRestStart", {
        description:
          "始める日か見せていた値が違うか、もう休めないので、始めずに、選べるものを出し直した",
      }),
  ])
  .openapi("GoalRestStart");

export const goalRestEndingSchema = z
  .object({
    changes: z.array(goalDecisionChangeSchema).openapi({
      description: "休みを終えた目標。端末はキャッシュに書く（同じ記録は同期でも届く）",
    }),
  })
  .openapi("GoalRestEnding");

export const toGoalEaseOptionsResponse = ({
  startedOn,
  currentGoal,
  rests,
  slowerPace,
}: GoalEaseOptions): z.infer<typeof goalEaseOptionsSchema> => ({
  startedOn,
  ...(currentGoal === undefined ? {} : { currentGoal }),
  rests,
  ...(slowerPace === undefined ? {} : { slowerPace }),
});

export const toGoalRestStartResponse = (
  start: GoalRestStart,
): z.infer<typeof goalRestStartSchema> =>
  match(start)
    .returnType<z.infer<typeof goalRestStartSchema>>()
    .with({ status: "decided" }, ({ status, goal }) => ({ status, changes: [toGoalChange(goal)] }))
    .with({ status: "recalculated" }, ({ status, options }) => ({
      status,
      options: toGoalEaseOptionsResponse(options),
    }))
    .exhaustive();

export const toGoalChange = (goal: Goal) =>
  toChangeBody("goal", goal.id, { status: "value", value: goal });
