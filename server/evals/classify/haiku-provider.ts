import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { ApiProvider, CallApiContextParams, ProviderResponse } from "promptfoo";
import { catchAnthropicFailure } from "../../src/durable-object/anthropic/catch-anthropic-failure";
import { createHaikuClassificationRequest } from "../../src/reply/durable-object/create-conversation-provider/create-haiku-classification-request";
import { readHaikuClassification } from "../../src/reply/durable-object/create-conversation-provider/read-haiku-classification";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { isRecentMealSet, recentMealSets } from "./recent-meal-sets";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

export default class HaikuProvider implements ApiProvider {
  id = (): string => "claude-haiku-5-5";

  callApi = async (prompt: string, context?: CallApiContextParams): Promise<ProviderResponse> => {
    const apiKey = readEvalApiKey();
    if (apiKey === undefined) {
      return { error: missingEvalApiKeyMessage };
    }
    const mealSet = context?.vars["recentMeals"];
    if (mealSet !== undefined && !isRecentMealSet(mealSet)) {
      return { error: `直近の食事 ${JSON.stringify(mealSet)} が評価の組に無い` };
    }
    // 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように
    const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com" });
    const called = await catchAnthropicFailure(
      client.messages.create(
        createHaikuClassificationRequest({
          body: prompt,
          recentMeals: isRecentMealSet(mealSet) ? recentMealSets[mealSet] : [],
        }),
      ),
    );
    if (R.isFailure(called)) {
      return { error: `Haiku 5.5 を呼べなかった（${describeLlmCallFailure(called.error)}）` };
    }
    const message = called.value;
    const tokenUsage = {
      prompt: message.usage.input_tokens,
      completion: message.usage.output_tokens,
      total: message.usage.input_tokens + message.usage.output_tokens,
    };
    const classification = readHaikuClassification(message);
    if (R.isFailure(classification)) {
      return { error: "Haiku 5.5 が答えなかったか、応答を読めなかった", tokenUsage };
    }
    return { output: classification.value.label, tokenUsage };
  };
}
