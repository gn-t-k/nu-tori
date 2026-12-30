import type Anthropic from "@anthropic-ai/sdk";
import type { AiUsage } from "../../domain/compute-ai-cost";

export const readUsage = (usage: Anthropic.Usage | Anthropic.Beta.BetaUsage): AiUsage => ({
  inputTokens: usage.input_tokens,
  cacheReadInputTokens: usage.cache_read_input_tokens ?? 0,
  cacheCreationInputTokens: usage.cache_creation_input_tokens ?? 0,
  outputTokens: usage.output_tokens,
  webSearchCount: usage.server_tool_use?.web_search_requests ?? 0,
});
