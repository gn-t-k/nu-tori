import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";
import type { ClassificationResult } from "../../domain/conversation-provider";
import type { LlmCallError } from "../../../domain/llm-call-error";
import { readHaikuClassification } from "./read-haiku-classification";
import { toLlmCallError } from "./to-llm-call-error";

const classificationTimeLimitMs = 30_000;

export const classifyWithHaiku = (
  client: Anthropic,
  userId: string,
  request: Anthropic.MessageCreateParamsNonStreaming,
): R.ResultAsync<ClassificationResult, LlmCallError> =>
  R.pipe(
    catchAnthropicFailure(
      client.messages.create(
        { ...request, metadata: { user_id: userId } },
        { timeout: classificationTimeLimitMs },
      ),
    ),
    R.mapError(toLlmCallError),
    R.andThen(readHaikuClassification),
  );
