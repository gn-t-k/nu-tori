import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { match, P } from "ts-pattern";
import { z } from "zod";
import acceptedRanges from "../../../../shared/accepted-ranges.json";
import { recordIdSchema } from "../../domain/record-id";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, failTool, succeedTool } from "./answer-tool-call";
import { describeRecordFailure } from "./describe-record-failure";
import { describeTool } from "./describe-tool";
import {
  describeRecordedAtProblem,
  localDateTimeRules,
  localDateTimeSchema,
} from "./local-date-time-schema";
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
- 体重の数字が言われているときに使う。数字が無ければ show_weight_input を使う。
- 記録した体重を言い直されたとき（打ち間違い、聞き間違い）は、correctsWeightId を付けて直す。付けずに記録すると、間違えた体重も残る。`,
      inputSchema: z.object({
        requestId: requestIdSchema,
        weightKilograms: z.number().describe(`体重（kg）。${minimum}〜${maximum}`),
        measuredAt: localDateTimeSchema.describe(
          `測った日時。${localDateTimeRules}。今測ったときは省く。直すときに省くと、元の測った日時のまま`,
        ),
        correctsWeightId: z
          .string()
          .optional()
          .describe(
            "言い直しで直す体重の、前の record_weight が返した weightId。新しく測った体重では省く",
          ),
      }),
      outputSchema: z.object({
        status: z.enum(["recorded", "already_recorded"]),
        weightId: z.string().describe("この体重を直すときに correctsWeightId に渡す ID"),
        latestWeight: weightSchema.nullable().describe("測った日時がいちばん新しい体重"),
      }),
      _meta: { ui: { visibility: ["model", "app"] } },
    },
    ({ requestId, weightKilograms, measuredAt, correctsWeightId }) =>
      answerToolCall(context, "record_weight", async () => {
        const corrected = recordIdSchema.optional().safeParse(correctsWeightId);
        if (!corrected.success) {
          return failTool(weightNotFound);
        }
        const now = new Date();
        const account = getAccountDurableObject(context.env, context.accountId);
        const request = { clientId: context.clientId, requestId, weightKilograms, measuredAt };
        const { result } = await (corrected.data === undefined
          ? account.recordPluginWeight(request, now)
          : account.correctPluginWeight({ ...request, correctsWeightId: corrected.data }, now));
        if (R.isFailure(result)) {
          return failTool(
            match(result.error)
              .with(
                {
                  name: "PluginWeightUnacceptableError",
                  problem: { type: "weight_out_of_range" },
                },
                () =>
                  `記録しなかった。weightKilograms は ${minimum}〜${maximum} の kg で書く（ポンドなら kg に直す）。`,
              )
              .with(
                {
                  name: "PluginWeightUnacceptableError",
                  problem: { type: "measured_at_unacceptable" },
                },
                ({ problem }) =>
                  `記録しなかった。measuredAt は、${describeRecordedAtProblem(problem.measuredAt)}`,
              )
              .with({ name: "PluginWeightNotCorrectableError" }, ({ reason }) =>
                match(reason)
                  .with("not_found", () => weightNotFound)
                  .with(
                    "not_recorded_by_plugin",
                    () =>
                      "nu-tori のアプリで記録した体重なので、ここからは直せない。アプリで直すよう伝える。",
                  )
                  .with(
                    "before_started_on",
                    () => "nu-tori を使い始めた日より前に測った体重なので、直せない。",
                  )
                  .exhaustive(),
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
        const { status, weightId } = result.value;
        const latestWeight = toWeightContent(result.value.today);
        return succeedTool(
          { status, weightId, latestWeight },
          [
            status === "recorded"
              ? `${weightKilograms} kg ${corrected.data === undefined ? "を記録した" : "に直した"}。`
              : `同じ requestId の ${weightKilograms} kg が記録済みなので、増やさなかった。`,
            `weightId: ${weightId}`,
            describeWeight(latestWeight),
          ].join("\n"),
        );
      }),
  );

const weightNotFound =
  "直さなかった。その correctsWeightId の体重は無い。record_weight が返した weightId を確かめる。";
