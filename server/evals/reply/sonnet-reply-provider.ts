import Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import type { ApiProvider, ProviderResponse } from "promptfoo";
import { findAttachedPhotoIds } from "../../src/reply/domain/find-attached-photo-ids";
import { replyAttemptTimeLimitMs } from "../../src/reply/domain/reply-attempt-time-limit-ms";
import { planMealCorrections } from "../../src/reply/domain/plan-meal-corrections";
import { createAnthropicConversationProvider } from "../../src/reply/durable-object/create-conversation-provider/create-anthropic-conversation-provider";
import { describeLlmCallFailure } from "../describe-llm-call-failure";
import { describeMealCorrection } from "./describe-meal-correction";
import { createEvalLookups } from "./create-eval-lookups";
import { replyEvalCases } from "./reply-eval-cases";
import { findEvalPhotos, readEvalPhoto } from "../photos/eval-photos";
import { missingEvalApiKeyMessage, readEvalApiKey } from "../read-eval-api-key";

export default class SonnetReplyProvider implements ApiProvider {
  id = (): string => "claude-sonnet-5-5";

  callApi = async (prompt: string): Promise<ProviderResponse> => {
    const apiKey = readEvalApiKey();
    if (apiKey === undefined) {
      return { error: missingEvalApiKeyMessage };
    }
    const evalCase = replyEvalCases.find(({ id }) => id === prompt);
    if (evalCase === undefined) {
      return { error: `場面 ${prompt} が評価の組に無い` };
    }
    // 呼び先を名指す。環境の ANTHROPIC_BASE_URL（エージェントの道具が置くことがある）に向かわないように。
    const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com", maxRetries: 0 });
    const found: string[] = [];
    const generated = await createAnthropicConversationProvider(client, "eval").generateReply(
      {
        context: evalCase.context,
        photos: findEvalPhotos(findAttachedPhotoIds(evalCase.context)).map(readEvalPhoto),
        lookups: createEvalLookups(evalCase, (rendered) => found.push(rendered)),
        onText: () => {},
      },
      AbortSignal.timeout(replyAttemptTimeLimitMs),
    );
    if (R.isFailure(generated)) {
      return { error: `返事を作れなかった（${describeLlmCallFailure(generated.error)}）` };
    }
    const { body, mealIds, corrections, repeatedMeals, usage } = generated.value;
    const { correctableMeals = [] } = evalCase.context.structuredValues;
    const mealCorrections = planMealCorrections(correctableMeals, corrections);
    if (R.isFailure(mealCorrections)) {
      return { error: mealCorrections.error.message };
    }
    const { removedMealIds } = mealCorrections.value;
    return {
      output: body,
      metadata: {
        mealIds,
        found,
        corrections: [
          ...mealCorrections.value.corrections.map(describeMealCorrection),
          ...correctableMeals
            .filter(({ mealId }) => removedMealIds.includes(mealId))
            .map(({ eatenAt }) => `${eatenAt} の食事を削除`),
        ],
        repeats: repeatedMeals.map(
          ({ eatenAt, dishNames }) => `${eatenAt} ${dishNames.join("、")}`,
        ),
      },
      tokenUsage: {
        prompt: usage.inputTokens,
        completion: usage.outputTokens,
        total: usage.inputTokens + usage.outputTokens,
      },
    };
  };
}
