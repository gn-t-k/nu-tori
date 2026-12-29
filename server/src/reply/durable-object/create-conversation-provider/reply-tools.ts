import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { addDays } from "../../../domain/add-days";
import { isCalendarDay } from "../../../domain/is-calendar-day";
import { renderIntakeSummary } from "../../domain/render-intake-summary";
import { renderMealSearchResult } from "../../domain/render-meal-search-result";
import { renderWeightHistory } from "../../domain/render-weight-history";
import type { ReplyLookups } from "../../domain/reply-lookups";

export const runReplyTool = (
  lookups: ReplyLookups,
  { id, name, input }: Pick<Anthropic.ToolUseBlock, "id" | "name" | "input">,
): Anthropic.ToolResultBlockParam => {
  const result = replyToolRunners.find((tool) => tool.name === name)?.run(lookups, input);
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
  lookUp: (lookups: ReplyLookups, input: z.output<TInput>) => string;
}) => ({
  name,
  definition: {
    name,
    description,
    strict: true,
    input_schema: { ...z.toJSONSchema(input), type: "object" },
  } satisfies Anthropic.Tool,
  run: (lookups: ReplyLookups, given: unknown): ToolResult => {
    const parsed = input.safeParse(given);
    return parsed.success
      ? { content: lookUp(lookups, parsed.data) }
      : { content: z.prettifyError(parsed.error), is_error: true };
  },
});

const calendarDaySchema = z.string().refine(isCalendarDay, "実在する日を YYYY-MM-DD で渡す");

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

const replyToolRunners = [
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
          .describe(
            "区切り方。week は月曜から日曜。weekday_or_weekend は平日と土日の2つに分ける。day は31日まで",
          ),
      })
      .refine(isListableByDay, "day で区切るのは31日まで"),
    lookUp: ({ summarizeIntake }, query) => renderIntakeSummary(summarizeIntake(query)),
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

export const replyTools: readonly Anthropic.Tool[] = replyToolRunners.map(
  ({ definition }) => definition,
);
