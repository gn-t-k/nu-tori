import { askEatingOut, logEatingOutCall } from "../../../durable-object/eating-out/ask-eating-out";
import type { SearchShopItem, ShopItemQuery } from "../../domain/search-shop-item";
import { searchAnswerSchema } from "./search-answer-schema";
import { toFoundShopItems } from "./to-found-shop-items";

export const createShopItemSearch =
  (eatingOut: object, { timeLimitMs }: { timeLimitMs: number } = { timeLimitMs: 2_000 }) =>
  async (query: Parameters<SearchShopItem>[0]): ReturnType<SearchShopItem> => {
    const startedAt = Date.now();
    const response = await askEatingOut(
      async () => (isEatingOut(eatingOut) ? eatingOut.search(query) : undefined),
      searchAnswerSchema,
      timeLimitMs,
    );
    const answer = response.result === "answered" ? response.answer : undefined;
    logEatingOutCall("eating_out_search", answer?.answer ?? response.result, response, startedAt);
    return answer?.answer === "found" ? toFoundShopItems(answer) : undefined;
  };

const isEatingOut = (
  binding: object,
): binding is { search: (query: ShopItemQuery) => Promise<unknown> } => "search" in binding;
