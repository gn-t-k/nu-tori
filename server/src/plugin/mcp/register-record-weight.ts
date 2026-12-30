import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { match, P } from "ts-pattern";
import { z } from "zod";
import acceptedRanges from "../../../../shared/accepted-ranges.json";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, failTool, succeedTool } from "./answer-tool-call";
import { describeRecordFailure } from "./describe-record-failure";
import { describeTool } from "./describe-tool";
import { localDateTimeRules, localDateTimeSchema } from "./local-date-time-schema";
import { requestIdSchema } from "./request-id-schema";
import { describeWeight, toWeightContent, weightSchema } from "./weight-content";
import type { ToolContext } from "./tool-context";

const { minimum, maximum } = acceptedRanges.weightKilograms;

export const registerRecordWeight = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "record_weight",
    {
      ...describeTool("体重を記録する", "add"),
      description: `使う人が測った体重を記録し、最後の体重を返す。
- 体重の数字が言われているときに使う。数字が無ければ show_weight_input を使う。`,
      inputSchema: z.object({
        requestId: requestIdSchema,
        weightKilograms: z.number().describe(`体重（kg）。${minimum}〜${maximum}`),
        measuredAt: localDateTimeSchema.describe(
          `測った日時。${localDateTimeRules}。今測ったときは省く`,
        ),
      }),
      outputSchema: z.object({
        status: z.enum(["recorded", "already_recorded"]),
        latestWeight: weightSchema.nullable().describe("測った日時がいちばん新しい体重"),
      }),
      _meta: { ui: { visibility: ["model", "app"] } },
    },
    ({ requestId, weightKilograms, measuredAt }) =>
      answerToolCall(context, "record_weight", async () => {
        const now = new Date();
        const { result } = await getAccountDurableObject(
          context.env,
          context.accountId,
        ).recordPluginWeight(
          { clientId: context.clientId, requestId, weightKilograms, measuredAt },
          now,
        );
        if (R.isFailure(result)) {
          return failTool(
            match(result.error)
              .with(
                { name: "PluginWeightUnacceptableError", reason: "weight_out_of_range" },
                () =>
                  `記録しなかった。weightKilograms は ${minimum}〜${maximum} の kg で書く（ポンドなら kg に直す）。`,
              )
              .with(
                { name: "PluginWeightUnacceptableError", reason: "measured_at_unacceptable" },
                () => `記録しなかった。measuredAt は、${localDateTimeRules}。`,
              )
              .with(
                {
                  name: P.union(
                    "PluginRecordAlreadyDeletedError",
                    "SyncWriteAllowanceExhaustedError",
                  ),
                },
                describeRecordFailure,
              )
              .exhaustive(),
          );
        }
        const { status } = result.value;
        const latestWeight = toWeightContent(result.value.today);
        return succeedTool(
          { status, latestWeight },
          [
            status === "recorded"
              ? `${weightKilograms} kg を記録した。`
              : `同じ requestId の ${weightKilograms} kg が記録済みなので、増やさなかった。`,
            describeWeight(latestWeight),
          ].join("\n"),
        );
      }),
  );
