import type { AiEstimate } from "../../domain/compute-ai-cost";

// 日本語の文は、多くて1字が1トークンほど
export const estimateUsage = ({
  characters,
  maximumOutputTokens,
  webSearchCount = 0,
}: {
  characters: number;
  maximumOutputTokens: number;
  webSearchCount?: number;
}): AiEstimate => ({ inputTokens: characters, outputTokens: maximumOutputTokens, webSearchCount });
