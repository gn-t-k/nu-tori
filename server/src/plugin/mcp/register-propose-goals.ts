import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { isCalendarDay } from "../../domain/is-calendar-day";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, failTool, succeedTool } from "./answer-tool-call";
import { bodyDataSchema, toBodyData } from "./body-data-schema";
import { deadlineRules, deadlineSchema } from "./deadline-schema";
import { describeGoalRejection } from "./describe-goal-rejection";
import { describeTool } from "./describe-tool";
import {
  describeGoalProposals,
  goalDirectionSchema,
  goalProposalsSchema,
  toGoalProposalsContent,
} from "./goal-proposals-content";
import type { ToolContext } from "./tool-context";

export const registerProposeGoals = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "propose_goals",
    {
      ...describeTool("目標案を出す", "read"),
      description: `体重を減らす・保つ・増やす目標の案と、案ごとの1日の目安を計算して返す。目標はまだ決めない。
- 目標を決めたい・変えたいと言われたときに使う。向きと期限が分からなければ、先に使う人に尋ねる。期限に希望が無ければ3か月後を勧める。
- 返った案を使う人に見せて、選んでもらう。目標体重や1日の目安を自分で計算しない。
- 使う人が目標体重を自分で決めたいときは、customTargetWeightKilograms を付けて、もう一度使う。`,
      inputSchema: z.object({
        direction: goalDirectionSchema,
        deadlineOn: deadlineSchema,
        customTargetWeightKilograms: z
          .number()
          .positive()
          .nullish()
          .describe("使う人が自分で決めた目標体重（kg）。言われていなければ省く"),
        bodyData: bodyDataSchema,
      }),
      outputSchema: goalProposalsSchema,
    },
    ({ direction, deadlineOn, customTargetWeightKilograms, bodyData }) =>
      answerToolCall(context, "propose_goals", async () => {
        const plan = toPlan({ direction, deadlineOn, customTargetWeightKilograms });
        if (plan === undefined) {
          return failTool(
            direction === "maintain"
              ? "体重を保つ目標には、deadlineOn と customTargetWeightKilograms を付けない。"
              : deadlineRules,
          );
        }
        const { result } = await getAccountDurableObject(
          context.env,
          context.accountId,
        ).proposePluginGoals({ plan, bodyData: toBodyData(bodyData) }, new Date());
        if (R.isFailure(result)) {
          return failTool(describeGoalRejection(result.error.reason));
        }
        const content = toGoalProposalsContent(result.value);
        return succeedTool(
          content,
          describeGoalProposals(content, result.value.customTargetWeight),
        );
      }),
  );

const toPlan = ({
  direction,
  deadlineOn,
  customTargetWeightKilograms,
}: {
  direction: z.infer<typeof goalDirectionSchema>;
  deadlineOn: string | null | undefined;
  customTargetWeightKilograms: number | null | undefined;
}) => {
  if (direction === "maintain") {
    return typeof deadlineOn !== "string" && typeof customTargetWeightKilograms !== "number"
      ? { direction }
      : undefined;
  }
  return typeof deadlineOn === "string" && isCalendarDay(deadlineOn)
    ? { direction, deadlineOn, customTargetWeightKg: customTargetWeightKilograms ?? undefined }
    : undefined;
};
