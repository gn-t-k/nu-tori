import { and, asc, count, eq, gte, lt } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { MenuPage } from "./insert-menu";
import { pagesPerBatch } from "./list-unread-pages";

const { menuPages } = catalogTables;

export const listMenuPages = (db: CatalogDatabase, menuId: number, batch?: number): MenuPage[] =>
  db
    .select({ url: menuPages.url, contentHash: menuPages.contentHash })
    .from(menuPages)
    .where(
      and(
        eq(menuPages.menuId, menuId),
        batch === undefined ? undefined : gte(menuPages.position, batch * pagesPerBatch),
        batch === undefined ? undefined : lt(menuPages.position, (batch + 1) * pagesPerBatch),
      ),
    )
    .orderBy(asc(menuPages.position))
    .all();

export const countMenuPages = (db: CatalogDatabase, menuId: number): number =>
  db.select({ count: count() }).from(menuPages).where(eq(menuPages.menuId, menuId)).get()?.count ??
  0;
