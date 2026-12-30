import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { match } from "ts-pattern";
import { z } from "zod";
import { recordIdSchema } from "../../domain/record-id";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, failTool, succeedTool } from "./answer-tool-call";
import { describeTool } from "./describe-tool";
import { describeDayTotals, dayTotalsSchema, toDayTotals } from "./day-totals";
import type { ToolContext } from "./tool-context";

export const registerDeleteMeal = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "delete_meal",
    {
      ...describeTool("食事を消す", "delete"),
      description: `record_meal で記録した食事を1つ消す。元には戻せない。
- 使う人が、記録を取り消したいか、直したいと言ったときに使う。
- nu-tori のアプリで記録した食事は消せない。`,
      inputSchema: z.object({
        mealId: z.string().describe("record_meal か get_today が返した mealId"),
      }),
      outputSchema: z.object({
        status: z.enum(["deleted", "already_deleted"]),
        today: dayTotalsSchema,
      }),
    },
    ({ mealId }) =>
      answerToolCall(context, "delete_meal", async () => {
        const parsedMealId = recordIdSchema.safeParse(mealId);
        if (!parsedMealId.success) {
          return failTool(mealNotFound);
        }
        const now = new Date();
        const { result } = await getAccountDurableObject(
          context.env,
          context.accountId,
        ).deleteReadMeal({ clientId: context.clientId, mealId: parsedMealId.data }, now);
        if (R.isFailure(result)) {
          return failTool(
            match(result.error)
              .with({ name: "MealNotFoundError" }, () => mealNotFound)
              .with(
                { name: "MealNotReadByPluginError" },
                () =>
                  "nu-tori のアプリで記録した食事なので、ここからは消せない。アプリで消すよう伝える。",
              )
              .with(
                { name: "SyncWriteAllowanceExhaustedError" },
                () =>
                  "この 24 時間の書き込みの数が上限に届いているので、消さなかった。時間をおいてやり直す。",
              )
              .exhaustive(),
          );
        }
        const { status } = result.value;
        const today = toDayTotals(result.value.today, now);
        return succeedTool(
          { status, today },
          [status === "deleted" ? "消した。" : "もう消してある。", describeDayTotals(today)].join(
            "\n",
          ),
        );
      }),
  );

const mealNotFound = "その mealId の食事は無い。get_today が返す今日の食事の mealId を確かめる。";
