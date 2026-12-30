import type { AiModel } from "./compute-ai-cost";

export type ShopIdentifier = {
  model: AiModel;
  identify: (
    request: { registeredNames: readonly string[]; words: string },
    signal: AbortSignal,
  ) => Promise<Identification>;
};

export type Identification =
  | { result: "answered"; shops: AnsweredShop[]; usage: TokenUsage }
  | { result: "failed"; errorType: string; usage: TokenUsage | undefined };

export type AnsweredShop = { name: string; domains: string[] };

export type TokenUsage = { inputTokens: number; outputTokens: number };
