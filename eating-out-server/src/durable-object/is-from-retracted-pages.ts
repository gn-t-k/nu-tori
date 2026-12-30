import { eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { menuPages, menuRetractions, menus } = catalogTables;

// 同じページでも AI の読みは毎回少し変わるので、行でなくページの指紋で比べる
export const isFromRetractedPages = (
  db: CatalogDatabase,
  shopId: number,
  contentHashes: readonly (string | null)[],
): boolean => {
  const retracted = new Set(
    db
      .select({ registered: menus.contentHash, page: menuPages.contentHash })
      .from(menuRetractions)
      .innerJoin(menus, eq(menus.id, menuRetractions.menuId))
      .leftJoin(menuPages, eq(menuPages.menuId, menus.id))
      .where(eq(menus.shopId, shopId))
      .all()
      .flatMap(({ registered, page }) => [registered, page])
      .filter((contentHash) => contentHash !== null),
  );
  return contentHashes.every((contentHash) => contentHash !== null && retracted.has(contentHash));
};
