import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { computeWrittenMealEatenAt } from "../../src/estimation/domain/compute-written-meal-eaten-at";
import { toWrittenMealsRequest } from "../../src/estimation/domain/to-written-meals-request";
import { identifyWrittenMeals } from "../../src/estimation/durable-object/create-estimation-provider/identify-written-meals";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

const runs = 5;

const cases = [
  { body: "朝ごはんにトーストとコーヒー", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "お昼はラーメンでした", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "夜ごはんは鶏の照り焼きとごはん", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "遅めの朝ごはんにパンケーキ", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "おやつにクッキーを3枚", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "夜食にカップ麺を食べた", sentAt: "2026-10-10T23:50:00+09:00" },
  { body: "朝はパン、昼はうどん", sentAt: "2026-10-10T21:30:00+09:00" },
  { body: "昨日の夜は焼肉", sentAt: "2026-10-10T21:30:00+09:00" },
] as const;

const apiKey = readEvalApiKey();
if (apiKey === undefined) {
  throw new Error(missingEvalApiKeyMessage);
}
// 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように
const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });

const readOnce = async (body: string, sentAt: Date): Promise<string> => {
  const sentText = { body, sentAt, timeZone: "Asia/Tokyo" };
  const identified = await identifyWrittenMeals(
    client,
    "eval",
    toWrittenMealsRequest(sentText, []),
    AbortSignal.timeout(90_000),
  );
  if (R.isFailure(identified)) {
    return `（失敗: ${describeLlmCallFailure(identified.error)}）`;
  }
  return identified.value.output.meals
    .map(({ eatenAt }) => {
      const kept = computeWrittenMealEatenAt(eatenAt, sentText);
      const keptLocal =
        kept === undefined
          ? "読めない"
          : new Date(kept.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(5, 16);
      return keptLocal === eatenAt.slice(5, 16)
        ? eatenAt.slice(5, 16)
        : `${eatenAt.slice(5, 16)}→${keptLocal}`;
    })
    .join(" / ");
};

const rows = await Promise.all(
  cases.map(async ({ body, sentAt }) => {
    const answers: string[] = [];
    for (let run = 0; run < runs; run += 1) {
      answers.push(await readOnce(body, new Date(sentAt)));
    }
    return `| ${body} | ${sentAt.slice(5, 16).replace("T", " ")} | ${answers.join(" | ")} |`;
  }),
);

console.log(
  [
    `| 文章 | 送った日時 | ${Array.from({ length: runs }, (_, run) => `${run + 1}回目`).join(" | ")} |`,
    `|---|---|${"---|".repeat(runs)}`,
    ...rows,
    "",
    "時刻は MM-DDTHH:mm。「→」は範囲の外で送った時刻に直したもの",
  ].join("\n"),
);
