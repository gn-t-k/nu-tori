import { isStale } from "../domain/is-stale";
import type { ShopStatus } from "../domain/shop-status";
import { summarizeUnconfirmedChecks } from "../domain/summarize-unconfirmed-checks";
import type { CatalogDatabase } from "./catalog-database";
import { findCurrentMenu } from "./find-current-menu";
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
    const current = findCurrentMenu(db, id);
    if (current === undefined) return [];
    const { hasChangedContent, latestReason } = summarizeUnconfirmedChecks(
      listUnconfirmedChecks(db, id, current),
      now,
    );
    return [
      {
        shop: name,
        domains: listDomains(db, id),
        url: current.sourceUrl,
        checkedAt: current.checkedAt.toISOString(),
        isStale: isStale(current.checkedAt, now),
        isStopped: stopChecks.isShopStopped(readStoppableShop(db, shop)),
        needsReading: hasChangedContent,
        failureReason: latestReason ?? null,
      },
    ];
  });
