import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { match } from "ts-pattern";
import { z } from "zod";
import { isCalendarDay } from "../../domain/is-calendar-day";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import type { GoalChoice } from "../../goal/domain/goal-offer";
import { answerToolCall, failTool, succeedTool, type ToolAnswer } from "./answer-tool-call";
import { bodyDataSchema, toBodyData } from "./body-data-schema";
import { dayTotalsSchema, describeDayTotals, toDayTotals } from "./day-totals";
import { deadlineSchema } from "./deadline-schema";
import { describeCustomTargetWeightRejection } from "./describe-custom-target-weight-rejection";
import { describeGoalRejection } from "./describe-goal-rejection";
import { describeTool } from "./describe-tool";
import { describeGoal, goalSchema, toGoalContent } from "./goal-content";
import {
  describeGoalProposals,
  goalDirectionSchema,
  goalOptionSchema,
  goalProposalsSchema,
  toGoalProposalsContent,
} from "./goal-proposals-content";
import { nutritionSchema } from "./nutrition-content";
import { requestIdSchema } from "./request-id-schema";
import type { ToolContext } from "./tool-context";

const decisionSchema = z.object({
  status: z.enum(["decided", "recalculated", "target_weight_rejected"]),
  goal: goalSchema.nullable().describe("今の目標"),
  newProposals: goalProposalsSchema
    .nullable()
    .describe("status が recalculated のとき、計算し直した案"),
  nearestTargetWeightKilograms: z
    .number()
    .nullable()
    .describe("status が target_weight_rejected のとき、受け付けるいちばん近い目標体重"),
  today: dayTotalsSchema,
});

export const registerDecideGoal = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "decide_goal",
    {
      ...describeTool("目標を決める", "replace"),
      description: `propose_goals の案から使う人が選んだものを、目標に決める。今の目標があれば、新しい目標に替わる。
- 使う人が案を見て、どれにするかを言ったときだけ使う。代わりに選ばない。
- 引数には、propose_goals が返した値をそのまま渡す。
- status が decided 以外なら、まだ決まっていない。返った内容を使う人に見せて、選び直してもらう。`,
      inputSchema: z.object({
        requestId: requestIdSchema,
        direction: goalDirectionSchema,
        startedOn: z.string().describe("propose_goals が返した startedOn"),
        deadlineOn: deadlineSchema,
        option: goalOptionSchema,
        targetWeightKilograms: z.number().positive().describe("選んだ案の目標体重"),
        dailyGuide: nutritionSchema.describe("選んだ案の1日の目安"),
        bodyData: bodyDataSchema.describe(
          "propose_goals に付けたときは、同じものを付ける。保存しない",
        ),
      }),
      outputSchema: decisionSchema,
    },
    ({
      requestId,
      direction,
      startedOn,
      deadlineOn,
      option,
      targetWeightKilograms,
      dailyGuide,
      bodyData,
    }) =>
      answerToolCall(context, "decide_goal", async () => {
        const choice = toChoice({ direction, deadlineOn, option, targetWeightKilograms });
        if (choice === undefined || !isCalendarDay(startedOn)) {
          return failTool(
            "決めなかった。direction・startedOn・deadlineOn・option に、propose_goals が返した値をそのまま渡す（option が maintain なのは direction が maintain のときだけで、そのとき deadlineOn は省く）。",
          );
        }
        const now = new Date();
        const { result } = await getAccountDurableObject(
          context.env,
          context.accountId,
        ).decidePluginGoal(
          {
            clientId: context.clientId,
            requestId,
            startedOn,
            choice,
            shown: {
              targetWeightKg: targetWeightKilograms,
              dailyGuide: {
                energyKcal: dailyGuide.energy_kcal,
                proteinG: dailyGuide.protein_g,
                fatG: dailyGuide.fat_g,
                carbohydrateG: dailyGuide.carbohydrate_g,
              },
            },
            bodyData: toBodyData(bodyData),
          },
          now,
        );
        if (R.isFailure(result)) {
          return failTool(
            match(result.error)
              .with({ name: "GoalSetupRequestRejectedError" }, ({ reason }) =>
                describeGoalRejection(reason),
              )
              .with(
                { name: "PluginGoalAlreadyReplacedError" },
                () =>
                  "この requestId で決めた目標は、そのあと別の目標に替わっている。もう一度この目標にするなら、propose_goals からやり直し、新しい requestId で送る。",
              )
              .exhaustive(),
          );
        }
        const { decision } = result.value;
        const today = toDayTotals(result.value.today, now);
        const goal = toGoalContent(result.value.today.goal);
        const unchanged = { goal, today, newProposals: null, nearestTargetWeightKilograms: null };
        return match(decision)
          .returnType<ToolAnswer<z.infer<typeof decisionSchema>>>()
          .with({ status: "decided" }, ({ status }) =>
            succeedTool(
              { ...unchanged, status },
              ["目標を決めた。", describeGoal(goal), describeDayTotals(today)].join("\n"),
            ),
          )
          .with({ status: "recalculated" }, ({ status, proposals }) => {
            const newProposals = toGoalProposalsContent({
              proposals,
              customTargetWeight: undefined,
            });
            return succeedTool(
              { ...unchanged, status, newProposals },
              [
                "まだ決めていない。見せた案の値が今の計算と違うので、計算し直した。使う人に見せて、選び直してもらう。",
                describeGoalProposals(newProposals, undefined),
              ].join("\n"),
            );
          })
          .with({ status: "custom_target_weight_rejected" }, (rejected) =>
            succeedTool(
              {
                ...unchanged,
                status: "target_weight_rejected",
                nearestTargetWeightKilograms: rejected.nearestAcceptedTargetWeightKg ?? null,
              },
              `まだ決めていない。使う人に見せて、選び直してもらう。${describeCustomTargetWeightRejection(rejected)}`,
            ),
          )
          .exhaustive();
      }),
  );

const toChoice = ({
  direction,
  deadlineOn,
  option,
  targetWeightKilograms,
}: {
  direction: z.infer<typeof goalDirectionSchema>;
  deadlineOn: string | null | undefined;
  option: z.infer<typeof goalOptionSchema>;
  targetWeightKilograms: number;
}): GoalChoice | undefined => {
  if (direction === "maintain" || option === "maintain") {
    return direction === option && typeof deadlineOn !== "string"
      ? { type: "maintain" }
      : undefined;
  }
  if (typeof deadlineOn !== "string" || !isCalendarDay(deadlineOn)) {
    return undefined;
  }
  return option === "custom"
    ? { type: "custom", direction, deadlineOn, targetWeightKg: targetWeightKilograms }
    : { type: "proposal", direction, deadlineOn, pace: option };
};
