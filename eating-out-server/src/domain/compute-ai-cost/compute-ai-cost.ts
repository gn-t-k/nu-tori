export type AiUsage = {
  inputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  outputTokens: number;
  webSearchCount: number;
};

// 始める前の見積もり。どれだけがキャッシュから読まれるかは分からない
export type AiEstimate = Pick<AiUsage, "inputTokens" | "outputTokens" | "webSearchCount">;

// 表を調べる Haiku 5.5 の、2026年12月の単価（ドル）。1回の入力が10万トークンを超えると、その回は全部が高いほうになる
export const computeAiCost = (usage: AiUsage): number => {
  const { inputTokens, cacheReadInputTokens, cacheCreationInputTokens } = usage;
  const promptTokens = inputTokens + cacheReadInputTokens + cacheCreationInputTokens;
  const prices =
    promptTokens > maximumTokensOfShortPrompt ? dollarsPerMillion.long : dollarsPerMillion.short;
  return (
    (inputTokens * prices.input +
      cacheReadInputTokens * prices.cacheRead +
      cacheCreationInputTokens * prices.cacheCreation +
      usage.outputTokens * prices.output) /
      1_000_000 +
    usage.webSearchCount * dollarsPerWebSearch
  );
};

const maximumTokensOfShortPrompt = 100_000;
const dollarsPerMillion = {
  short: { input: 0.1, cacheRead: 0.01, cacheCreation: 0.125, output: 0.5 },
  long: { input: 0.5, cacheRead: 0.05, cacheCreation: 0.625, output: 2.5 },
};
const dollarsPerWebSearch = 0.01;
