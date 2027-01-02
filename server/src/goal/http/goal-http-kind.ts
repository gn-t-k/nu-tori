import { z } from "@hono/zod-openapi";
import { dailyGuidePlanSchema } from "../../http/goal-setup-routes/daily-guide-plan-schema";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { computeGoalDirection } from "../domain/compute-goal-direction";
import { type Goal, goalEndReasons, pacePlans } from "../domain/goal";
import { goalDirections } from "../domain/goal-direction";

const goalRecordSchema = z
  .object({
    id: z.string(),
    startedOn: z.string().openapi({
      description: "開始の日（YYYY-MM-DD）。目標が当たり始める日",
      example: "2026-10-01",
    }),
    startingWeightTrendKg: z.number().openapi({
      description: "開始の日以前で最も新しい体重の傾向",
    }),
    targetWeightKg: z.number(),
    decidedAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
    timeZone: z.string().openapi({
      description: "目標を決めた要求のタイムゾーン",
      example: "Asia/Tokyo",
    }),
    direction: z.enum(goalDirections).openapi({
      description:
        "向き（減量・増量・維持）。weightChange が無ければ維持、あれば目標体重が開始の日の体重の傾向より小さいとき減量、ほかは増量",
    }),
    weightChange: z
      .object({
        deadlineOn: z.string().openapi({
          description: "期限（YYYY-MM-DD）。休んだ日数だけ延びている",
          example: "2026-12-24",
        }),
        pacePlan: z.enum(pacePlans).openapi({
          description: "速さの案。ゆるめ・標準・ハードと、自分で決めた目標体重（custom）",
        }),
      })
      .optional()
      .openapi({ description: "減量・増量の目標だけに付く" }),
    rests: z
      .array(
        z.object({
          id: z.string(),
          startedOn: z.string().openapi({
            description: "休みを始めた日（YYYY-MM-DD）",
            example: "2026-11-02",
          }),
          resumesOn: z.string().openapi({
            description:
              "休む前の1日の目安に戻る日（YYYY-MM-DD）。休みの日は startedOn から前の日まで。startedOn と同じなら、始めた日に終えた0日の休み",
            example: "2026-11-09",
          }),
          dailyGuide: dailyGuidePlanSchema,
        }),
      )
      .optional()
      .openapi({
        description:
          "休んだことのある減量・増量の目標だけに付く。始めた日の早い順。休みを始めるか終えると、同じ目標の変更がもう一度届く",
      }),
    achievement: z
      .object({
        achievedOn: z
          .string()
          .openapi({ description: "達成した日（YYYY-MM-DD）", example: "2026-12-10" }),
        judgedAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
        timeZone: z.string().openapi({
          description: "達成を判定した要求のタイムゾーン",
          example: "Asia/Tokyo",
        }),
      })
      .optional()
      .openapi({
        description: "達成した減量・増量の目標だけに付く。達成すると、同じ目標の変更がもう一度届く",
      }),
    deadlineConfirmation: z
      .object({
        deadlineWeightTrendKg: z.number().openapi({ description: "期限の日の体重の傾向" }),
        confirmedAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
        timeZone: z.string().openapi({
          description: "期限の日を確定した要求のタイムゾーン",
          example: "Asia/Tokyo",
        }),
      })
      .optional()
      .openapi({
        description:
          "期限の日が確定した減量・増量の目標だけに付く。確定すると、同じ目標の変更がもう一度届く",
      }),
    closure: z
      .object({
        endedOn: z.string().openapi({
          description: "終わった日（YYYY-MM-DD）。次の目標の開始の日",
          example: "2026-10-20",
        }),
        nextGoalId: z.string(),
        endReason: z.enum(goalEndReasons).openapi({
          description:
            "終わり方。立て直しによる切り替え（switched）と、期限後の維持に移ったこと（moved_to_maintenance）",
        }),
      })
      .optional()
      .openapi({ description: "閉じた目標だけに付く。閉じると、同じ目標の変更がもう一度届く" }),
  })
  .openapi({
    description: "kind が goal の変更の record。目標は消えない",
  });

export const goalHttpKind: HttpRecordKind<Goal, never, typeof goalRecordSchema> = {
  writes: undefined,
  recordSchema: goalRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    startedOn: value.startedOn,
    startingWeightTrendKg: value.startingWeightTrendKg,
    targetWeightKg: value.targetWeightKg,
    decidedAt: value.decidedAt.getTime(),
    timeZone: value.timeZone,
    direction: computeGoalDirection(value),
    weightChange: value.weightChange,
    rests: value.rests.length === 0 ? undefined : [...value.rests],
    achievement:
      value.achievement === undefined
        ? undefined
        : { ...value.achievement, judgedAt: value.achievement.judgedAt.getTime() },
    deadlineConfirmation:
      value.deadlineConfirmation === undefined
        ? undefined
        : {
            ...value.deadlineConfirmation,
            confirmedAt: value.deadlineConfirmation.confirmedAt.getTime(),
          },
    closure: value.closure,
  }),
};
