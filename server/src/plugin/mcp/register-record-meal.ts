import { R } from "@praha/byethrow";
import type { McpServer } from "@modelcontextprotocol/server";
import { match, P } from "ts-pattern";
import { z } from "zod";
import { foodCompositionMatchRule } from "../../domain/food-composition/food-composition-match-rule";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, failTool, succeedTool } from "./answer-tool-call";
import { describeReadMealProblem } from "./describe-read-meal-problem";
import { describeRecordFailure } from "./describe-record-failure";
import { describeTool } from "./describe-tool";
import { nutritionSchema } from "./nutrition-content";
import { localDateTimeRules, localDateTimeSchema } from "./local-date-time-schema";
import { requestIdSchema } from "./request-id-schema";
import { describeDayTotals, dayTotalsSchema, toDayTotals } from "./day-totals";
import { describeMeal, mealSchema, toMealContent } from "./meal-content";
import type { ToolContext } from "./tool-context";

const sourceSchema = z
  .discriminatedUnion("type", [
    z
      .object({ type: z.literal("food_composition"), foodNumber: z.string() })
      .describe("find_foods の候補。栄養は nu-tori が番号から計算する"),
    z
      .object({
        type: z.literal("nutrition_label"),
        basisGrams: z
          .number()
          .describe("表示の値が何 g 分か（100 g あたりなら 100。ml は g とみなす）"),
        nutrients: nutritionSchema
          .extend({
            fiber_g: z.number().exactOptional(),
            salt_equivalent_g: z.number().exactOptional(),
          })
          .describe("表示に書かれたままの値。食べた量には直さない"),
      })
      .describe("栄養成分表示か店の公表値。kcal・たんぱく質・脂質・炭水化物がそろうときだけ使う"),
    z
      .object({
        type: z.literal("estimated"),
        nutrientsPer100Grams: nutritionSchema
          .extend({ fiber_g: z.number(), salt_equivalent_g: z.number() })
          .describe("可食部 100 g あたりの、一般的な値の見立て"),
      })
      .describe("成分表に合う食品も、表示の値も無いとき"),
  ])
  .describe(
    `栄養の出どころ。food_composition を優先する。${foodCompositionMatchRule}市販品で表示の値が分かるときは nutrition_label、どちらも無いときだけ estimated にする`,
  );

const dishSchema = z.object({
  name: z.string().describe("料理か商品の名前（親子丼、味噌汁 など）"),
  quantity: z.number().describe("食べた量。unit で数える（2個なら 2、半分なら 0.5）"),
  unit: z.string().describe("料理を数える単位（杯、皿、個、枚 など）"),
  ingredients: z
    .array(
      z.object({
        name: z.string(),
        grams: z
          .number()
          .describe(
            "食べた分ぜんぶの可食部の g。1単位あたりではない。食べる状態の重さで書く（ご飯は炊いたあと、麺はゆでたあと）",
          ),
        source: sourceSchema,
      }),
    )
    .describe("料理の材料。調理に使った油と調味料も入れる。市販品は、商品そのもの1つでよい"),
});

const recordedMealSchema = z.object({
  status: z
    .enum(["recorded", "already_recorded"])
    .describe("already_recorded は、同じ requestId と同じ内容が記録済みで、増えていないこと"),
  meal: mealSchema,
  today: dayTotalsSchema,
});

export const registerRecordMeal = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "record_meal",
    {
      ...describeTool("食事を記録する", "add"),
      description: `使う人が食べたものを、料理と材料に分けて、1食として記録する。記録した栄養と、今日の合計・目安・残りを返す。
- 食べたと伝えられたときに使う。これから食べる予定や、栄養の質問だけのときは使わない。
- 先に find_foods で材料の食品番号を調べる。
- 量が言われていなければ、一般的な1人前で見積もる。
- 違う時刻に食べたものは、別の食事として記録する。
- 直すときは、delete_meal で消してから、新しい requestId で記録しなおす。`,
      inputSchema: z.object({
        requestId: requestIdSchema,
        eatenAt: localDateTimeSchema.describe(
          `食べた日時。${localDateTimeRules}。今食べたときは省く`,
        ),
        dishes: z.array(dishSchema),
      }),
      outputSchema: recordedMealSchema,
    },
    ({ requestId, eatenAt, dishes }) =>
      answerToolCall(context, "record_meal", async () => {
        const now = new Date();
        const { result } = await getAccountDurableObject(
          context.env,
          context.accountId,
        ).recordReadMeal({ clientId: context.clientId, requestId, eatenAt, dishes }, now);
        if (R.isFailure(result)) {
          return failTool(
            match(result.error)
              .with({ name: "ReadMealUnacceptableError" }, ({ problems }) =>
                [
                  "記録しなかった。次を直して、もう一度送る。",
                  ...problems.map((problem) => `- ${describeReadMealProblem(problem)}`),
                ].join("\n"),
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
        const today = toDayTotals(result.value.today, now);
        const meal = toMealContent(result.value.meal, today.timeZone);
        return succeedTool(
          { status, meal, today },
          [
            status === "recorded"
              ? "記録した。"
              : "同じ requestId と同じ内容の食事が記録済みなので、増やさなかった。別の食事なら、新しい requestId で送る。",
            describeMeal(meal),
            ...(result.value.today.meals.some(({ id }) => id === meal.mealId)
              ? []
              : ["今日の食事ではないので、下の合計には入っていない。"]),
            describeDayTotals(today),
          ].join("\n"),
        );
      }),
  );
