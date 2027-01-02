import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { addDays } from "../../../domain/add-days";
import { foodCompositionQueryRules } from "../../../domain/food-composition/food-composition-query-rules";
import { recordIdSchema } from "../../../domain/record-id";
import { isCalendarDay } from "../../../domain/is-calendar-day";
import { summarizedNutrientNames } from "../../../meal/domain/summarize-nutrients";
import { renderFoundFoods } from "../../domain/render-found-foods";
import { renderIntakeSummary } from "../../domain/render-intake-summary";
import { renderMealSearchResult } from "../../domain/render-meal-search-result";
import { renderWeightHistory } from "../../domain/render-weight-history";
import { renderNutrientSummary } from "../../domain/render-nutrient-summary";
import { renderComparedFoods, renderShopItems } from "../../domain/render-shop-items";
import { replyGuides, replyGuideTopics } from "../../domain/reply-guides";
import type { ReplyLookups } from "../../domain/reply-lookups";
import { maximumViewedPhotos } from "../../domain/view-photos";
import { toPhotoBlocks } from "./to-photo-blocks";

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

type ToolResult = {
  content: NonNullable<Anthropic.ToolResultBlockParam["content"]>;
  is_error?: true;
};

const defineReplyTool = <TInput extends z.ZodObject>({
  name,
  description,
  input,
  strict = true,
  lookUp,
}: {
  name: string;
  description: string;
  input: TInput;
  strict?: boolean;
  lookUp: (
    lookups: ReplyLookups,
    input: z.output<TInput>,
  ) => ToolResult["content"] | Promise<ToolResult["content"]>;
}) => ({
  name,
  definition: {
    name,
    description,
    strict,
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

const isEatenAt = (value: string): boolean =>
  /^.{10}T\d{2}:\d{2}$/u.test(value) && isCalendarDay(value.slice(0, "YYYY-MM-DD".length));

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

const isListableByDay = ({
  days: { firstDay, lastDay },
  by,
}: {
  days: { firstDay: string; lastDay: string };
  by: string;
}): boolean => by !== "day" || lastDay < addDays(firstDay, 31);

const alwaysOfferedTools = [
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
  defineReplyTool({
    name: "find_foods",
    // strict のツールをこれ以上増やすと、提供元が「The compiled grammar is too large」の 400 で返事ごと断る（2027-01-01）
    strict: false,
    description:
      "食べ物の栄養を、日本食品標準成分表（八訂）から、食べる量にした値で調べる。食べ物や料理の栄養を尋ねられたときと、足すとよい食べ物をすすめるのに、とれる量を数字で添えるときに使う。もう食べた食事の栄養には使わない。合いそうな順の候補を返すので、その食べ物と、生・ゆでなどの状態に合うものを選ぶ。合うものが無ければ、成分表に無いとみなす。市販品や店の商品は、名前では見つからない。",
    input: z.object({
      foods: z
        .array(
          z.object({
            words: z
              .string()
              .refine((words) => words.trim() !== "", "空の言葉は渡さない")
              .describe(`食べ物を探す言葉。書き方:\n${foodCompositionQueryRules}`),
            edibleGrams: z
              .number()
              .refine((grams) => grams > 0, "0 より大きい g を渡す")
              .describe(
                "食べる部分の g。尋ねられた量か、量が書かれていなければ、ふだん1回に食べる量（ご飯1膳なら 150、バナナ1本なら 100）。100 g あたりを尋ねられたら 100",
              ),
          }),
        )
        .refine((foods) => foods.length >= 1, "食べ物を1つは渡す")
        .refine((foods) => foods.length <= 10, "1回に調べるのは10個まで")
        .describe("調べる食べ物。比べるときや、いくつかすすめるときは、1回にまとめる。10個まで"),
      nutrients: z
        .array(z.enum(summarizedNutrientNames))
        .describe(
          "カロリー・たんぱく質・脂質・炭水化物のほかに調べる栄養。尋ねられたものだけ。無ければ空",
        ),
    }),
    lookUp: ({ findFoods }, query) => renderFoundFoods(findFoods(query), query.nutrients),
  }),
  defineReplyTool({
    name: "compare_with_remaining",
    strict: false,
    description:
      "これから食べるものの候補を、次の食事に使える量と比べ、合う順に並べて返す。写真のメニューの品や、この人が挙げた候補が、残りに収まるかを答える前に使う。組み合わせて食べるなら、足した値の候補も入れる。find_shop_items で調べた品には要らない。",
    input: z.object({
      foods: z
        .array(
          z.object({
            name: z.string().trim().min(1),
            energyKcal: z
              .number()
              .nonnegative()
              .describe(
                "1回に食べる量の kcal。書かれていればその値、無ければ見積もり。定食はご飯と汁物も含める",
              ),
            proteinG: z.number().nonnegative(),
            fatG: z.number().nonnegative(),
            carbohydrateG: z.number().nonnegative(),
            estimated: z.boolean().describe("kcal を見積もったなら true"),
          }),
        )
        .refine((foods) => foods.length >= 1, "候補を1つは渡す")
        .refine((foods) => foods.length <= 12, "1回に比べるのは12個まで")
        .describe("候補。12個まで"),
    }),
    lookUp: ({ compareWithRemaining }, { foods }) =>
      renderComparedFoods(compareWithRemaining(foods)),
  }),
  defineReplyTool({
    name: "read_guide",
    strict: false,
    description: `体づくりの手引きを読む。下のことを尋ねられたら、答える前に使う。\n${replyGuideTopics.map((topic) => `- ${topic}: ${replyGuides[topic].whenToRead}`).join("\n")}`,
    input: z.object({
      topic: z.enum(replyGuideTopics).describe("読む手引き。尋ねられたことに合う1つだけ"),
    }),
    lookUp: ({ readGuide }, { topic }) => readGuide(topic),
  }),
  defineReplyTool({
    name: "view_photos",
    strict: false,
    description: `前に送られた写真を見る。会話に「写真 ID」のある写真のことや、写真で記録した食事の見た目を尋ねられ、文字の記録だけでは答えられないときに使う。1回に${maximumViewedPhotos}枚まで返す。`,
    input: z.object({
      photoIds: z.array(recordIdSchema).describe("会話にある写真 ID。無ければ空"),
      mealEatenAts: z
        .array(z.string().refine(isEatenAt, "実在する日時を YYYY-MM-DDTHH:mm で渡す"))
        .describe("写真を見る食事の日時。YYYY-MM-DDTHH:mm。無ければ空"),
    }),
    lookUp: async ({ viewPhotos }, query) => {
      const photos = await viewPhotos(query);
      return photos.length === 0 ? "その写真は無い" : toPhotoBlocks(photos);
    },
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
        "品を挙げて尋ねられたときの、品の名前。「並盛」「大盛」のような大きさは入れず、「カレーの大盛」なら「カレー」と渡す（全部の大きさの値が返る）。挙げていなければ空",
      ),
  }),
  lookUp: async ({ findShopItems }, { shop, item }) =>
    findShopItems === undefined
      ? "この店の値は分からない"
      : renderShopItems(await findShopItems({ shop, item: item === "" ? undefined : item })),
});

const replyToolRunners = [...alwaysOfferedTools, shopItemsTool];

export const listReplyTools = ({
  findShopItems,
}: Pick<ReplyLookups, "findShopItems">): Anthropic.Tool[] =>
  (findShopItems === undefined ? alwaysOfferedTools : replyToolRunners).map(
    ({ definition }) => definition,
  );
