import { and, desc, eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { type CheckedMenu, isSameMenu } from "./confirm-checked-menu";

const { menuRetractions, menus } = catalogTables;

export const isRetracted = (db: CatalogDatabase, shopId: number, menu: CheckedMenu): boolean => {
  const lastRetracted = db
    .select({ menuId: menus.id, contentHash: menus.contentHash })
    .from(menuRetractions)
    .innerJoin(menus, eq(menus.id, menuRetractions.menuId))
    .where(and(eq(menus.shopId, shopId), eq(menus.contentHash, menu.contentHash)))
    .orderBy(desc(menus.id))
    .limit(1)
    .get();
  return lastRetracted !== undefined && isSameMenu(db, lastRetracted, menu);
};
