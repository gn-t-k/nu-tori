import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { match } from "ts-pattern";
import type { ClassificationMeal, ConversationProvider } from "../../domain/conversation-provider";
import {
  classificationCriteria,
  classificationCriteriaWithRecentMeals,
} from "./classification-criteria";
import { haikuClassificationOutputSchema } from "./haiku-classification-output-schema";

// 確信度を返さないので、答えを meal・conversation・unsure の3つにし、unsure は会話として扱う（#419 の「読み分け」）
export const createHaikuClassificationRequest = ({
  body,
  recentMeals,
}: Parameters<
  ConversationProvider["classifySentText"]
>[0]): Anthropic.MessageCreateParamsNonStreaming => ({
  model: "claude-haiku-5-5",
  max_tokens: 256,
  // 読み分けは短い判断なので思考を切る（Haiku 5.5 は effort が high 以下なら切れる）
  thinking: { type: "disabled" },
  ...(recentMeals.length === 0
    ? { system: classificationSystem, messages: [{ role: "user", content: body }] }
    : {
        system: classificationSystemWithRecentMeals,
        messages: [{ role: "user", content: renderWithRecentMeals(body, recentMeals) }],
      }),
  output_config: { effort: "low", format: zodOutputFormat(haikuClassificationOutputSchema) },
});

const classificationSystem = [
  "あなたは食事の記録アプリで、利用者が書いて送った文章を読み分けます。利用者の文章はユーザーのメッセージ1つで届きます。",
  "",
  `- meal: ${classificationCriteria.meal}`,
  `- conversation: ${classificationCriteria.conversation}`,
  "- unsure: meal と conversation のどちらとも決めきれない",
  "",
  "meal にした文章は食事として記録され、conversation と unsure にした文章には AI が返事をします。label に1つを答えてください。",
].join("\n");

const classificationSystemWithRecentMeals = [
  "あなたは食事の記録アプリで、利用者が書いて送った文章を読み分けます。ユーザーのメッセージには、直近に記録した食事の一覧と、送った文章が届きます。",
  "",
  `- meal: ${classificationCriteriaWithRecentMeals.meal}`,
  `- conversation: ${classificationCriteriaWithRecentMeals.conversation}`,
  "- unsure: meal と conversation のどちらとも決めきれない",
  "",
  classificationCriteriaWithRecentMeals.boundary,
  "",
  "meal にした文章は新しい食事として記録され、conversation と unsure にした文章には AI が返事をします。label に1つを答えてください。",
].join("\n");

const renderWithRecentMeals = (body: string, recentMeals: readonly ClassificationMeal[]): string =>
  ["直近に記録した食事:", ...recentMeals.map(renderMeal), "", "送った文章:", body].join("\n");

const renderMeal = ({ day, eatenAt, estimation, dishes }: ClassificationMeal): string => {
  const contents = dishes
    .map(({ name, ingredientNames }) =>
      ingredientNames.length === 0 ? name : `${name}（${ingredientNames.join("、")}）`,
    )
    .join("、");
  const progress = match(estimation)
    .with("awaiting", () => "料理を推定しているところ")
    .with("failed", () => "料理を推定できなかった")
    .with("settled", () => (dishes.length === 0 ? "料理なし" : ""))
    .exhaustive();
  const dayName = match(day)
    .with("yesterday", () => "昨日")
    .with("today", () => "今日")
    .exhaustive();
  return ["-", dayName, eatenAt.slice("YYYY-MM-DDT".length), contents, progress]
    .filter((part) => part !== "")
    .join(" ");
};
