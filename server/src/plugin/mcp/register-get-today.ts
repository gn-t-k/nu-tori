import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, succeedTool } from "./answer-tool-call";
import { describeTool } from "./describe-tool";
import { describeDayTotals, dayTotalsSchema, toDayTotals } from "./day-totals";
import { describeGoal, goalSchema, toGoalContent } from "./goal-content";
import { describeMeal, mealSchema, toMealContent } from "./meal-content";
import { describeWeight, toWeightContent, weightSchema } from "./weight-content";
import type { ToolContext } from "./tool-context";

export const registerGetToday = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "get_today",
    {
      ...describeTool("今日の状況を見る", "read"),
      description: `今日の食事と栄養の合計、1日の目安、目安までの残り、最後の体重、今の目標を返す。nu-tori のアプリで記録したものも入る。
- 今日食べたもの、残り、最後の体重、目標を聞かれたときと、消す食事の mealId を知りたいときに使う。
- record_meal と delete_meal の返事にも今日の合計と残りがあるので、その直後には要らない。`,
      outputSchema: dayTotalsSchema.extend({
        meals: z.array(mealSchema),
        latestWeight: weightSchema.nullable(),
        goal: goalSchema.nullable(),
      }),
    },
    () =>
      answerToolCall(context, "get_today", async () => {
        const now = new Date();
        const { result } = await getAccountDurableObject(context.env, context.accountId).readToday(
          now,
        );
        const today = {
          ...toDayTotals(result, now),
          meals: result.meals.map((meal) => toMealContent(meal, result.timeZone)),
          latestWeight: toWeightContent(result),
          goal: toGoalContent(result.goal),
        };
        return succeedTool(
          today,
          [
            describeDayTotals(today),
            describeWeight(today.latestWeight),
            describeGoal(today.goal),
            today.meals.length === 0 ? "今日の食事: まだ記録が無い" : "今日の食事:",
            ...today.meals.map((meal) => `- ${describeMeal(meal)}`),
          ].join("\n"),
        );
      }),
  );
