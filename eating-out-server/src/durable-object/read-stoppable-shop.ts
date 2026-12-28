import { desc, eq } from "drizzle-orm";
import type { StoppableShop } from "../domain/is-hit-by-stop";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import type { Shop } from "./list-shops";

const { checks, shopDomains, shopNames } = catalogTables;

export const readStoppableShop = (db: CatalogDatabase, shop: Shop): StoppableShop => {
  const calledNames = db
    .select({ nameKey: shopNames.nameKey })
    .from(shopNames)
    .where(eq(shopNames.shopId, shop.id))
    .all()
    .map(({ nameKey }) => nameKey);
  const domains = db
    .select({ domain: shopDomains.domain })
    .from(shopDomains)
    .where(eq(shopDomains.shopId, shop.id))
    .all()
    .map(({ domain }) => domain);
  const lastCheck = db
    .select({ sourceUrl: checks.sourceUrl })
    .from(checks)
    .where(eq(checks.shopId, shop.id))
    .orderBy(desc(checks.startedAt), desc(checks.id))
    .limit(1)
    .get();
  const sources = [lastCheck, findCurrentMenu(db, shop.id)].flatMap((source) =>
    source === undefined ? [] : [new URL(source.sourceUrl).hostname],
  );
  return { names: [shop.name, ...calledNames], domains: [...domains, ...sources] };
};
