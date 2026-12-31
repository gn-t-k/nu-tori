import { match } from "ts-pattern";
import { z } from "zod";
import type { PluginGoal } from "../domain/read-plugin-today";
import { goalDirectionSchema } from "./goal-proposals-content";

export const goalSchema = z.object({
  direction: goalDirectionSchema,
  targetWeightKilograms: z.number(),
  startedOn: z.string(),
  deadlineOn: z.string().nullable().describe("期限。体重を保つ目標では null"),
});

export type GoalContent = z.infer<typeof goalSchema>;

export const toGoalContent = (goal: PluginGoal | undefined): GoalContent | null =>
  goal === undefined
    ? null
    : {
        direction: goal.direction,
        targetWeightKilograms: goal.targetWeightKg,
        startedOn: goal.startedOn,
        deadlineOn: goal.deadlineOn ?? null,
      };

export const describeGoal = (goal: GoalContent | null): string =>
  goal === null
    ? "今の目標: まだ決めていない（propose_goals で案を出せる）"
    : `今の目標: ${match(goal.direction)
        .with("lose", () => "減らす")
        .with("maintain", () => "保つ")
        .with("gain", () => "増やす")
        .exhaustive()}、目標体重 ${goal.targetWeightKilograms} kg${
        goal.deadlineOn === null ? "" : `、期限 ${goal.deadlineOn}`
      }`;
