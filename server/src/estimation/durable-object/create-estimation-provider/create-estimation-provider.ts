import Anthropic from "@anthropic-ai/sdk";
import type { EstimationProvider } from "../../domain/estimation-provider";
import { createAnthropicEstimationProvider } from "./create-anthropic-estimation-provider";

export const createEstimationProvider = (env: Env, accountId: string): EstimationProvider =>
  createAnthropicEstimationProvider(
    new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 }),
    accountId,
    // 店の品を聞かなければ、外食サーバーを引く料理も無い。引くかどうかはここだけで切り替わる
    { asksShopItem: env.USES_EATING_OUT === "true" },
  );
