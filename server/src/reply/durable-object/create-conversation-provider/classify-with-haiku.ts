import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";
import type { ClassificationResult } from "../../domain/conversation-provider";
import { LlmCallError } from "../../../domain/llm-call-error";
import { createHaikuClassificationRequest } from "./create-haiku-classification-request";
import { readHaikuClassification } from "./read-haiku-classification";

const classificationTimeLimitMs = 30_000;

export const classifyWithHaiku = (
  client: Anthropic,
  userId: string,
  body: string,
): R.ResultAsync<ClassificationResult, LlmCallError> =>
  R.pipe(
    catchAnthropicFailure(
      client.messages.create(
        { ...createHaikuClassificationRequest(body), metadata: { user_id: userId } },
        { timeout: classificationTimeLimitMs },
      ),
    ),
    R.mapError(
      (failure) =>
        new LlmCallError({
          errorType: match(failure)
            .with({ name: "LlmCallTimedOutError" }, () => "timed_out")
            .with(
              { name: "LlmCallBadRequestError" },
              { name: "LlmCallError" },
              ({ errorType }) => errorType,
            )
            .exhaustive(),
          cause: failure.cause,
        }),
    ),
    R.andThen(readHaikuClassification),
  );
