import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { addDays } from "../../../domain/add-days";
import { isCalendarDay } from "../../../domain/is-calendar-day";
import { summarizedNutrientNames } from "../../../meal/domain/summarize-nutrients";
import { renderIntakeSummary } from "../../domain/render-intake-summary";
import { renderMealRepeatAnswer } from "../../domain/render-meal-repeat-answer";
import { renderMealSearchResult } from "../../domain/render-meal-search-result";
import { renderWeightHistory } from "../../domain/render-weight-history";
import { renderNutrientSummary } from "../../domain/render-nutrient-summary";
import { renderShopItems } from "../../domain/render-shop-items";
import type { ReplyLookups } from "../../domain/reply-lookups";

export const runReplyTool = async (
  lookups: ReplyLookups,
  { id, name, input }: Pick<Anthropic.ToolUseBlock, "id" | "name" | "input">,
): Promise<Anthropic.ToolResultBlockParam> => {
  const result = await replyToolRunners.find((tool) => tool.name === name)?.run(lookups, input);
  return {
    type: "tool_result",
    tool_use_id: id,
    ...(result ?? { content: `${name} というツールは無い`, is_error: true }),
  };
};

type ToolResult = { content: string; is_error?: true };

const defineReplyTool = <TInput extends z.ZodObject>({
  name,
  description,
  input,
  lookUp,
}: {
  name: string;
  description: string;
  input: TInput;
  lookUp: (lookups: ReplyLookups, input: z.output<TInput>) => string | Promise<string>;
}) => ({
  name,
  definition: {
    name,
    description,
    strict: true,
    input_schema: { ...z.toJSONSchema(input), type: "object" },
  } satisfies Anthropic.Tool,
  run: async (lookups: ReplyLookups, given: unknown): Promise<ToolResult> => {
    const parsed = input.safeParse(given);
    return parsed.success
      ? { content: await lookUp(lookups, parsed.data) }
      : { content: z.prettifyError(parsed.error), is_error: true };
  },
});

const calendarDaySchema = z
  .string()
  .refine(isCalendarDay, { error: "実在する日を YYYY-MM-DD で渡す", abort: true });

const daysSchema = z
  .object({
    firstDay: calendarDaySchema.describe("最初の日。YYYY-MM-DD"),
    lastDay: calendarDaySchema.describe("最後の日。この日を含む。YYYY-MM-DD"),
  })
  .refine(({ firstDay, lastDay }) => firstDay <= lastDay, "firstDay を lastDay より後にしない")
  .describe("調べる期間");

const summarizedDaysSchema = daysSchema.refine(
  ({ firstDay, lastDay }) => lastDay < addDays(firstDay, 366),
  "1回に調べるのは1年まで",
);

const eatenAtSchema = z.string().refine(
  (value) => {
    const [day = "", time = "", ...rest] = value.split("T");
    return isCalendarDay(day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && rest.length === 0;
  },
  { error: "実在する日時を YYYY-MM-DDTHH:mm で渡す" },
);

const isListableByDay = ({
  days: { firstDay, lastDay },
  by,
}: {
  days: { firstDay: string; lastDay: string };
  by: string;
}): boolean => by !== "day" || lastDay < addDays(firstDay, 31);

const recordTools = [
  defineReplyTool({
    name: "search_meals",
    description:
      "この人が記録した食事を、期間と、料理か材料の名前で探す。記録の値に無い前の食事のことや、いつ・何回食べたかを尋ねられたときに使う。当てはまる食事の数と、新しい順に20食までの日時・料理・栄養を返す。",
    input: z.object({
      days: daysSchema,
      words: z
        .array(z.string().refine((word) => word.trim() !== "", "空の言葉は渡さない"))
        .describe(
          "料理か材料の名前の一部。どれか1つを含む食事が当たる。「揚げ物」のような種類は、唐揚げ・から揚げ・とんかつ・天ぷら・フライ・コロッケのように、料理の名前と表記の違いに広げて渡す。空なら、期間の食事が全部当たる",
        ),
      slots: z.array(z.enum(["朝", "昼", "夜", "間食"])).describe("食べた時間帯。空なら全部"),
    }),
    lookUp: ({ searchMeals }, query) => renderMealSearchResult(searchMeals(query)),
  }),
  defineReplyTool({
    name: "repeat_meal",
    description:
      "前に記録した食事と同じものを、この人がいま応える発言を送った時刻の食事として、新しく記録する。「記録しといて」「昨日と同じの記録して」のように、前の食事と同じものの記録を頼まれたときだけ使う。どの食事のことか1つに決まってから、body を書く前に呼ぶ。",
    input: z.object({
      eatenAt: eatenAtSchema.describe("元の食事の日時。YYYY-MM-DDTHH:mm"),
      dishNames: z
        .array(z.string())
        .min(1)
        .describe(
          "記録する料理の名前。元の食事にあるとおりに書く。料理を名指しされていなければ、元の食事の料理を全部",
        ),
    }),
    lookUp: ({ repeatMeal }, query) => renderMealRepeatAnswer(repeatMeal(query)),
  }),
  defineReplyTool({
    name: "summarize_intake",
    description:
      "この人が食べた量を、期間を区切って1日の平均（カロリーと P・F・C）にまとめる。記録の値にある前の7日より広い期間の食べ方や、先月と今月、平日と土日のような比べを尋ねられたときに使う。",
    input: z
      .object({
        days: summarizedDaysSchema,
        by: z
          .enum(["day", "week", "month", "weekday_or_weekend"])
          .describe("区切り方。week は月曜から日曜。day は31日まで"),
      })
      .refine(isListableByDay, "day で区切るのは31日まで"),
    lookUp: ({ summarizeIntake }, query) => renderIntakeSummary(summarizeIntake(query)),
  }),
  defineReplyTool({
    name: "summarize_nutrients",
    description:
      "この人がとったミネラル・ビタミン・食物繊維・食塩などの1日平均を、国の基準の量、多くとれた料理と一緒に返す。その栄養が足りているか、何からとれているか、1週間より長い期間の量、記録の値に無い種類の量を尋ねられたときに使う。",
    input: z.object({
      days: summarizedDaysSchema,
      nutrients: z
        .array(z.enum(summarizedNutrientNames))
        .describe(
          "調べる栄養。尋ねられたものだけ。「ビタミン」のように広く尋ねられたら、当てはまるものを全部",
        ),
    }),
    lookUp: ({ summarizeNutrients }, query) => renderNutrientSummary(summarizeNutrients(query)),
  }),
  defineReplyTool({
    name: "read_weight_history",
    description:
      "この人の体重の移り変わりを、期間を区切って返す。記録の値にある4週より前からの体重の変化や、いちばん軽かった日を尋ねられたときに使う。",
    input: z
      .object({
        days: summarizedDaysSchema,
        by: z
          .enum(["day", "week", "month"])
          .describe("区切り方。week は月曜から日曜。day は31日まで"),
      })
      .refine(isListableByDay, "day で区切るのは31日まで"),
    lookUp: ({ readWeightHistory }, query) => renderWeightHistory(readWeightHistory(query)),
  }),
];

const shopItemsTool = defineReplyTool({
  name: "find_shop_items",
  description:
    "外食の店の品と、店が公表している栄養の値を調べる。店の名前を挙げて、何を食べるかや、その店の品のことを相談されたときに使う。品を挙げていなければ、次の食事に使える量に収まる品を選んで返す。",
  input: z.object({
    shop: z.string().trim().min(1).describe("店の名前。書かれたとおり"),
    item: z
      .string()
      .trim()
      .describe(
        "品を挙げて尋ねられたときの、品の名前。「並盛」「大盛」のような大きさは入れない。挙げていなければ空",
      ),
  }),
  lookUp: async ({ findShopItems }, { shop, item }) =>
    findShopItems === undefined
      ? "この店の値は分からない"
      : renderShopItems(await findShopItems({ shop, item: item === "" ? undefined : item })),
});

const replyToolRunners = [...recordTools, shopItemsTool];

export const listReplyTools = ({
  findShopItems,
}: Pick<ReplyLookups, "findShopItems">): Anthropic.Tool[] =>
  (findShopItems === undefined ? recordTools : replyToolRunners).map(
    ({ definition }) => definition,
  );
