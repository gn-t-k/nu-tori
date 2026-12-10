export type TokenUsage = { type: "uncached"; inputTokens: number; outputTokens: number };

// inputTokens はキャッシュの外の分（Anthropic の input_tokens）
export type CachedTokenUsage = {
  type: "cached";
  inputTokens: number;
  outputTokens: number;
  cacheCreationInputTokens: number;
  cacheReadInputTokens: number;
};
