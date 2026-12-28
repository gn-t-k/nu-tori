import Anthropic from "@anthropic-ai/sdk";
import type { ShopIdentifier } from "../../domain/shop-identifier";
import { identifyShops, model } from "./identify-shops";

// bindings.secret() で宣言すると、値が置かれていないときにデプロイが失敗する
export type AnthropicKey = { ANTHROPIC_API_KEY?: string };

export const createShopIdentifier = ({
  ANTHROPIC_API_KEY: apiKey,
}: AnthropicKey): ShopIdentifier | undefined => {
  if (apiKey === undefined || apiKey === "") return undefined;
  const client = new Anthropic({ apiKey, maxRetries: 1 });
  return { model, identify: (request, signal) => identifyShops(client, request, signal) };
};
