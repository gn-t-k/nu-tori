import { eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checks, menus, searches } = catalogTables;

export const deleteShopValues = (db: CatalogDatabase, shopId: number): boolean =>
  [checks, searches, menus].flatMap((table) =>
    db.delete(table).where(eq(table.shopId, shopId)).returning({ id: table.id }).all(),
  ).length > 0;
