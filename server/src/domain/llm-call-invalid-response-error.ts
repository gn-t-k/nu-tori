import { ErrorFactory } from "@praha/error-factory";
import type { CachedTokenUsage, TokenUsage } from "./token-usage";

export class LlmCallInvalidResponseError extends ErrorFactory({
  name: "LlmCallInvalidResponseError",
  message: "提供元の応答を読めなかった",
  fields: ErrorFactory.fields<{ usage: TokenUsage | CachedTokenUsage }>(),
}) {}
