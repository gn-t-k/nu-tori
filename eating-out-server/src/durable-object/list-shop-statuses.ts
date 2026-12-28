import { isStale } from "../domain/is-stale";
import type { ShopStatus } from "../domain/shop-status";
import { summarizeUnconfirmedChecks } from "../domain/summarize-unconfirmed-checks";
import type { CatalogDatabase } from "./catalog-database";
import { findCurrentMenu } from "./find-current-menu";
import { findLastConfirmation } from "./find-last-confirmation";
import { listDomains } from "./list-domains";
import { listShops } from "./list-shops";
import { listUnconfirmedChecks } from "./list-unconfirmed-checks";
import { readStoppableShop } from "./read-stoppable-shop";
import type { StopChecks } from "./read-stops";

export const listShopStatuses = (
  db: CatalogDatabase,
  stopChecks: StopChecks,
  now: Date,
): ShopStatus[] =>
  listShops(db).flatMap((shop) => {
    const { id, name } = shop;
    const lastConfirmation = findLastConfirmation(db, id);
    if (lastConfirmation === undefined) return [];
    const { retractedAt } = lastConfirmation;
    const current = findCurrentMenu(db, id);
    const { hasChangedContent, latestReason } = summarizeUnconfirmedChecks(
      listUnconfirmedChecks(db, id, lastConfirmation),
      now,
    );
    return [
      {
        shop: name,
        domains: listDomains(db, id),
        url: (current ?? lastConfirmation).sourceUrl,
        checkedAt: current?.checkedAt.toISOString() ?? null,
        isStale: current !== undefined && isStale(current.checkedAt, retractedAt, now),
        isStopped: stopChecks.isShopStopped(readStoppableShop(db, shop)),
        isRetracted: retractedAt !== null,
        needsReading: hasChangedContent || retractedAt !== null,
        failureReason: latestReason ?? null,
      },
    ];
  });
