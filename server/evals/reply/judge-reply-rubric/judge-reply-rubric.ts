import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { R } from "@praha/byethrow";
import { z } from "zod";
import { catchAnthropicFailure } from "../../../src/durable-object/anthropic/catch-anthropic-failure";
import { describeLlmCallFailure } from "../../describe-llm-call-failure";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../../read-eval-api-key";

export type ReplyRubricConfig = { rubric: readonly string[] };

type ComponentResult = {
  pass: boolean;
  score: 0 | 1;
  reason: string;
  assertion: { type: "llm-rubric"; value: string };
};

type RubricResult = {
  pass: boolean;
  score: 0 | 1;
  reason: string;
  componentResults?: ComponentResult[];
  tokensUsed?: { prompt: number; completion: number; total: number };
};

export const judgeReplyRubric = async (
  output: string,
  context: {
    config: ReplyRubricConfig;
    vars: { contextText: string };
    metadata?: { found?: readonly string[] };
  },
): Promise<RubricResult> => {
  const { rubric } = context.config;
  const apiKey = readEvalApiKey();
  if (apiKey === undefined) {
    return failed(missingEvalApiKeyMessage);
  }
  const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });
  const called = await catchAnthropicFailure(
    client.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8192,
      system: judgeInstructions,
      messages: [
        {
          role: "user",
          content: renderJudgeInput(
            [
              context.vars.contextText,
              ...(context.metadata?.found ?? []).map((found) => `前の記録を調べた結果:\n${found}`),
            ].join("\n\n"),
            output,
            rubric,
          ),
        },
      ],
      output_config: { effort: "medium", format: zodOutputFormat(verdictsSchema) },
    }),
  );
  if (R.isFailure(called)) {
    return failed(`判定役を呼べなかった（${describeLlmCallFailure(called.error)}）`);
  }
  const message = called.value;
  if (message.stop_reason !== "end_turn") {
    return failed(`判定役が答えなかった（${message.stop_reason}）`);
  }
  const text = message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  const { input_tokens: prompt, output_tokens: completion } = message.usage;
  return {
    ...toRubricResult(rubric, verdictsSchema.parse(JSON.parse(text)).verdicts),
    tokensUsed: { prompt, completion, total: prompt + completion },
  };
};

export const toRubricResult = (
  rubric: readonly string[],
  verdicts: readonly Verdict[],
): RubricResult => {
  const numbers = verdicts.map(({ rubricNumber }) => rubricNumber).toSorted((a, b) => a - b);
  if (numbers.join(",") !== rubric.map((_, index) => index + 1).join(",")) {
    return failed(`判定役が項目 1〜${rubric.length} に1つずつ答えなかった（${numbers.join(",")}）`);
  }
  const componentResults = rubric.map((value, index): ComponentResult => {
    const verdict = verdicts.find(({ rubricNumber }) => rubricNumber === index + 1);
    const pass = verdict?.pass ?? false;
    return {
      pass,
      score: pass ? 1 : 0,
      reason: verdict?.reason ?? "",
      assertion: { type: "llm-rubric", value },
    };
  });
  const failedCount = componentResults.filter(({ pass }) => !pass).length;
  return {
    pass: failedCount === 0,
    score: failedCount === 0 ? 1 : 0,
    reason: `守ることの ${rubric.length} 項目のうち ${failedCount} 項目が通らなかった`,
    componentResults,
  };
};

const failed = (reason: string): RubricResult => ({ pass: false, score: 0, reason });

const judgeInstructions = [
  "あなたは、食事と体重の記録アプリが使う人に返した返事を、守ることの項目ごとに判定します。",
  "<Context> は、アプリが返事を作るときに渡した文脈（直近の会話と記録、記録の値、いま応える発言）です。<Output> は返事の本文です。<Rubric> は番号つきの守ることの項目です。",
  "項目ごとに、ほかの項目とは別に判定します。返事がその項目の文のとおりなら pass を true に、そうでなければ false にします。その項目にかかわらない点では判定しません。",
  "すべての項目に1つずつ答え、rubricNumber に項目の番号を入れます。reason には、判断の根拠を、返事の文を引いて日本語で1〜2文で書きます。",
].join("\n");

const renderJudgeInput = (contextText: string, output: string, rubric: readonly string[]): string =>
  [
    `<Context>\n${contextText}\n</Context>`,
    `<Output>\n${output}\n</Output>`,
    `<Rubric>\n${rubric.map((value, index) => `${index + 1}. ${value}`).join("\n")}\n</Rubric>`,
  ].join("\n");

const verdictsSchema = z.object({
  verdicts: z.array(
    z.object({ rubricNumber: z.number().int(), reason: z.string(), pass: z.boolean() }),
  ),
});

type Verdict = z.infer<typeof verdictsSchema>["verdicts"][number];
