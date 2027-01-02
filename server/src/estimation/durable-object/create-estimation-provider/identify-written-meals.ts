import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { z } from "zod";
import type { DayOfWeek } from "../../../domain/day-of-week";
import type {
  EstimationProvider,
  EstimationProviderReply,
  IdentifiedWrittenMeals,
  WrittenMealsRequest,
} from "../../domain/estimation-provider";
import { foodCompositionQuerySection } from "./food-composition-query-section";
import { identifiedDishSchema, identifiedShopDishSchema } from "./identified-dish-schema";
import { toIdentifiedDishes } from "./to-identified-dishes";
import { personalNotesSection } from "./personal-notes-section";
import { requestStructuredOutput } from "./request-structured-output";
import { shopItemSection } from "./shop-item-section";

// 食べた日時は LLM に決めさせ、目安の時刻は指示に書かない（#419 の「文章の食事」）
export const identifyWrittenMeals = async (
  client: Anthropic,
  userId: string,
  { asksShopItem = false, ...request }: WrittenMealsRequest & { asksShopItem?: boolean },
  signal: AbortSignal,
): R.ResultAsync<
  EstimationProviderReply<IdentifiedWrittenMeals>,
  R.InferFailure<EstimationProvider["identifyWrittenMeals"]>
> => {
  const timeLimitMs = 90_000;
  const requested = await requestStructuredOutput(
    client,
    {
      model: "claude-sonnet-5",
      system: asksShopItem ? `${system}\n\n${shopItemSection("文章")}` : system,
      content: [{ type: "text", text: toInstruction(request) }],
      schema: asksShopItem ? identifiedShopMealsSchema : identifiedWrittenMealsSchema,
      userId,
      timeLimitMs,
    },
    signal,
  );
  return R.pipe(
    requested,
    R.map(({ output, usage }) => ({
      output: {
        meals: output.meals.map(({ eatenAt, dishes }) => ({
          eatenAt,
          dishes: toIdentifiedDishes({ dishes }).dishes,
        })),
      },
      usage,
    })),
  );
};

const toInstruction = ({ body, sentAt, personalNotes }: WrittenMealsRequest): string =>
  [
    ...personalNotesSection(personalNotes).flatMap((section) => [section, ""]),
    `送った日時: ${sentAt.localDateTime.replace("T", " ")}（${dayOfWeekNames[sentAt.dayOfWeek]}）`,
    "送った文章:",
    body,
  ].join("\n");

const dayOfWeekNames: Readonly<Record<DayOfWeek, string>> = {
  sunday: "日曜日",
  monday: "月曜日",
  tuesday: "火曜日",
  wednesday: "水曜日",
  thursday: "木曜日",
  friday: "金曜日",
  saturday: "土曜日",
};

const identifiedWrittenMealsSchema = z.object({
  meals: z.array(z.object({ eatenAt: z.string(), dishes: z.array(identifiedDishSchema) })),
});

const identifiedShopMealsSchema = z.object({
  meals: z.array(z.object({ eatenAt: z.string(), dishes: z.array(identifiedShopDishSchema) })),
});

const system = `あなたは、使う人が食べたものを書いた文章から、栄養を計算するための食事と料理と材料の一覧を作る。文章と一緒に、文章を送った日時と曜日が渡る。

## 食事と日時
- 食べた時刻の違う食事を、別の食事として答える（「朝はパン、昼はうどん」なら2つ）。同じときに食べたものは1つの食事にまとめる。
- 食事ごとに、食べた日時を、送った日時と同じ書き方（YYYY-MM-DDTHH:mm）で答える。「昨日」「今朝」などは送った日時を基準に考える。
- 文章から食べた日時が分からないときは、送った日時にする。

## 料理と材料
- 料理ごとに、名前・量・単位を答える。単位はその料理を数える自然なもの（杯、皿、個、本、枚など）にする。
- 料理ごとに、材料を1つ以上答える。書かれた材料に加え、その料理に一般的に使う材料や油や調味料も、無理なく推定できる範囲で含める。
- 材料ごとに、名前・量・単位と、食べた分の可食部の g（edibleGrams）を答える。edibleGrams は、その量ぜんぶの g の合計で、1 単位あたりの g ではない（50 g なら 50、卵 2 個なら約 100、牛乳 200 ml なら約 205）。皮・骨・殻のように食べない部分は含めない。
- 量は、書かれていればその量、書かれていなければ一般的な1人前を見積もる。

${foodCompositionQuerySection}

## 栄養成分表示（nutritionLabel）
- 文章からは読まないので、いつも null にする。

## 食べたものが無いとき
- 食べたものが書かれていない、または見分けられないときは、meals を空にする。理由は答えない。`;
