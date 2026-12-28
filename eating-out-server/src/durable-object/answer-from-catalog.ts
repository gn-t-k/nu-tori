import { computeRetryAfterSeconds } from "../domain/compute-retry-after-seconds";
import type { SearchAnswer, SearchQuery } from "../domain/search-answer";
import { answerFromShop } from "./answer-from-shop";
import type { CatalogDatabase } from "./catalog-database";
import { findShop } from "./find-shop";
import type { StopChecks } from "./read-stops";
import { readStoppableShop } from "./read-stoppable-shop";

export const answerFromCatalog = (
  db: CatalogDatabase,
  { shop: words, item }: SearchQuery,
  stopChecks: StopChecks,
  now: Date,
): SearchAnswer => {
  if (stopChecks.isServiceStopped) {
    return { answer: "not_found", reason: "stopped", retryAfterSeconds: null };
  }
  const shop = findShop(db, words);
  if (shop === undefined) {
    const reason = "unknown_shop";
    const failure = { reason, consecutiveCount: 1, failedAt: now } as const;
    return {
      answer: "not_found",
      reason,
      retryAfterSeconds: computeRetryAfterSeconds(failure, now),
    };
  }
  if (stopChecks.isShopStopped(readStoppableShop(db, shop))) {
    return { answer: "not_found", reason: "stopped", shop: shop.name, retryAfterSeconds: null };
  }
  return answerFromShop(db, shop, item, now);
};
