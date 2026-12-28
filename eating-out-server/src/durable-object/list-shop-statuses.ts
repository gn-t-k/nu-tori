import { computeExpiresAt } from "../domain/compute-expires-at";
import type { ShopStatus } from "../domain/shop-status";
import { summarizeUnconfirmedChecks } from "../domain/summarize-unconfirmed-checks";
import type { CatalogDatabase } from "./catalog-database";
import { findCurrentMenu } from "./find-current-menu";
import { listDomains } from "./list-domains";
import { listShops } from "./list-shops";
import { listUnconfirmedChecks } from "./list-unconfirmed-checks";

export const listShopStatuses = (db: CatalogDatabase, now: Date): ShopStatus[] =>
  listShops(db).flatMap(({ id, name }) => {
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
        isStale: now > computeExpiresAt(current.checkedAt),
        needsReading: hasChangedContent,
        failureReason: latestReason ?? null,
      },
    ];
  });
