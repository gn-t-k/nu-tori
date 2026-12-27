import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { computeSha256Hex } from "../../../domain/compute-sha256-hex";
import { LlmCallInvalidResponseError } from "../../../domain/llm-call-invalid-response-error";
import type { TokenUsage } from "../../../domain/token-usage";
import { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";
import type { MealFeedbackProvider } from "../../domain/meal-feedback-provider";
import { createSonnetFeedbackRequest } from "./create-sonnet-feedback-request";

export const createAnthropicMealFeedbackProvider = (
  client: Anthropic,
  accountId: string,
): MealFeedbackProvider => {
  // 提供元の濫用の検知に使う識別子。アカウント ID は元に戻せない形（SHA-256）にして渡す
  const userId = computeSha256Hex(accountId);
  return {
    writeFeedback: async (request, signal) => {
      const metadata = { user_id: await userId };
      return R.pipe(
        catchAnthropicFailure(
          client.messages.create({ ...createSonnetFeedbackRequest(request), metadata }, { signal }),
        ),
        R.andThen(readFeedback),
      );
    },
  };
};

const readFeedback = ({
  content,
  stop_reason,
  usage: { input_tokens, output_tokens },
}: Anthropic.Message): R.Result<
  { body: string; usage: TokenUsage },
  LlmCallInvalidResponseError
> => {
  const usage: TokenUsage = {
    type: "uncached",
    inputTokens: input_tokens,
    outputTokens: output_tokens,
  };
  return stop_reason === "end_turn"
    ? R.succeed({
        body: content.map((block) => (block.type === "text" ? block.text : "")).join(""),
        usage,
      })
    : R.fail(new LlmCallInvalidResponseError({ usage }));
};
