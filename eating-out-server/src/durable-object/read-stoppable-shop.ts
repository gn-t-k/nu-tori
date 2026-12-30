import { and, eq } from "drizzle-orm";
import type { Evidence } from "../domain/evidence";
import type { StoppableShop } from "../domain/is-hit-by-stop";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import { findLastCheck } from "./find-last-check";
import { listDomains } from "./list-domains";
import { listMenuPages } from "./list-menu-pages";
import type { Shop } from "./list-shops";

const { shopNames } = catalogTables;

export const readStoppableShop = (
  db: CatalogDatabase,
  shop: Shop,
  domainEvidences?: readonly Evidence[],
): StoppableShop => {
  const calledNames = db
    .select({ nameKey: shopNames.nameKey })
    .from(shopNames)
    .where(and(eq(shopNames.shopId, shop.id), eq(shopNames.evidence, "developer")))
    .all()
    .map(({ nameKey }) => nameKey);
  const current = findCurrentMenu(db, shop.id);
  const sources = [
    ...[findLastCheck(db, shop.id), current].flatMap((source) => source?.sourceUrl ?? []),
    ...(current === undefined ? [] : listMenuPages(db, current.menuId).map(({ url }) => url)),
  ].map((url) => new URL(url).hostname);
  return {
    names: [shop.name, ...calledNames],
    domains: [...listDomains(db, shop.id, domainEvidences), ...new Set(sources)],
  };
};
