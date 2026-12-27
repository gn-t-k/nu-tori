import type { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { LlmCallError } from "../../../domain/llm-call-error";
import type { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";

export const toLlmCallError = (
  failure: R.InferFailure<ReturnType<typeof catchAnthropicFailure>>,
): LlmCallError =>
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
  });
