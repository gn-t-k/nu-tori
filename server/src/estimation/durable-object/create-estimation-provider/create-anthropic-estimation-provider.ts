import type Anthropic from "@anthropic-ai/sdk";
import { computeSha256Hex } from "../../../domain/compute-sha256-hex";
import type { EstimationProvider } from "../../domain/estimation-provider";
import { identifyDishes } from "./identify-dishes";
import { identifyIngredient } from "./identify-ingredient";
import { identifyWrittenMeals } from "./identify-written-meals";
import { matchIngredients } from "./match-ingredients";
import { matchShopItem } from "./match-shop-item";

export const createAnthropicEstimationProvider = (
  client: Anthropic,
  accountId: string,
  { asksShopItem }: { asksShopItem: boolean } = { asksShopItem: false },
): EstimationProvider => {
  // 提供元の濫用の検知に使う識別子。アカウント ID は元に戻せない形（SHA-256）にして渡す
  const userId = computeSha256Hex(accountId);
  return {
    identifyDishes: async ({ target, ...request }, signal) =>
      target.type === "ingredient"
        ? identifyIngredient(client, await userId, target.ingredient, signal)
        : identifyDishes(client, await userId, { ...request, target, asksShopItem }, signal),
    identifyWrittenMeals: async (request, signal) =>
      identifyWrittenMeals(client, await userId, { ...request, asksShopItem }, signal),
    matchShopItem: async (request, signal) => matchShopItem(client, await userId, request, signal),
    matchIngredients: async (request, signal) =>
      matchIngredients(client, await userId, request, signal),
  };
};
