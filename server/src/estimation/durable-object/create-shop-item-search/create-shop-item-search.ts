import { match, P } from "ts-pattern";
import { askEatingOut, logEatingOutCall } from "../../../durable-object/eating-out/ask-eating-out";
import { computeRequester } from "../../../durable-object/eating-out/compute-requester";
import type {
  SearchShopItem,
  ShopItemQuery,
  ShopItemSearchResult,
} from "../../domain/search-shop-item";
import { searchAnswerSchema } from "./search-answer-schema";
import { toFoundShopItems } from "./to-found-shop-items";

export const createShopItemSearch =
  (
    eatingOut: object,
    { accountId, timeLimitMs = 8_000 }: { accountId: string; timeLimitMs?: number },
  ) =>
  async (query: Parameters<SearchShopItem>[0]): ReturnType<SearchShopItem> => {
    const startedAt = Date.now();
    const response = await askEatingOut(
      async () =>
        isEatingOut(eatingOut)
          ? eatingOut.search({
              ...query,
              requester: await computeRequester(accountId, new Date(startedAt)),
            })
          : undefined,
      searchAnswerSchema,
      timeLimitMs,
    );
    const answer = response.result === "answered" ? response.answer : undefined;
    logEatingOutCall("eating_out_search", answer?.answer ?? response.result, response, startedAt);
    return match(answer)
      .returnType<ShopItemSearchResult>()
      .with({ answer: "found" }, (found) => ({ type: "found", found: toFoundShopItems(found) }))
      .with({ answer: "not_found" }, ({ itemNames }) =>
        itemNames.length === 0
          ? { type: "unavailable" }
          : { type: "not_on_menu", menuItemNames: itemNames },
      )
      .with({ answer: P.union("choose_shop", "pending", "failed") }, undefined, () => ({
        type: "unavailable",
      }))
      .exhaustive();
  };

const isEatingOut = (
  binding: object,
): binding is { search: (query: ShopItemQuery & { requester: string }) => Promise<unknown> } =>
  "search" in binding;
