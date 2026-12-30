export type AiUsage = {
  inputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
  outputTokens: number;
  webSearchCount: number;
};

// 始める前の見積もり。どれだけがキャッシュから読まれるかは分からない
export type AiEstimate = Pick<AiUsage, "inputTokens" | "outputTokens" | "webSearchCount">;

// model は、DB に残る呼び出しのもの。単価を知らなければ、費用を小さく見せないように、いちばん高くなる単価で計算する
export const computeAiCost = (model: string, usage: AiUsage): number => {
  const costs = Object.entries(pricesByModel).map(([known, selectPrices]) => ({
    known,
    cost: computeCost(selectPrices, usage),
  }));
  return (
    costs.find(({ known }) => known === model)?.cost ?? Math.max(...costs.map(({ cost }) => cost))
  );
};

type DollarsPerMillion = {
  input: number;
  cacheRead: number;
  cacheCreation: number;
  output: number;
};
type SelectPrices = (promptTokens: number) => DollarsPerMillion;

// 2026年12月の単価。Haiku は、1回の入力が10万トークンを超えると、その回は全部が高いほうになる
const pricesByModel = {
  "claude-haiku-5-5": (promptTokens) =>
    promptTokens > 100_000
      ? { input: 0.5, cacheRead: 0.05, cacheCreation: 0.625, output: 2.5 }
      : { input: 0.1, cacheRead: 0.01, cacheCreation: 0.125, output: 0.5 },
  "claude-sonnet-5-6": () => ({ input: 2, cacheRead: 0.1, cacheCreation: 2.5, output: 10 }),
} satisfies Record<string, SelectPrices>;
const dollarsPerWebSearch = 0.01;

export type AiModel = keyof typeof pricesByModel;

const computeCost = (
  selectPrices: SelectPrices,
  {
    inputTokens,
    cacheReadInputTokens,
    cacheCreationInputTokens,
    outputTokens,
    webSearchCount,
  }: AiUsage,
): number => {
  const prices = selectPrices(inputTokens + cacheReadInputTokens + cacheCreationInputTokens);
  return (
    (inputTokens * prices.input +
      cacheReadInputTokens * prices.cacheRead +
      cacheCreationInputTokens * prices.cacheCreation +
      outputTokens * prices.output) /
      1_000_000 +
    webSearchCount * dollarsPerWebSearch
  );
};
