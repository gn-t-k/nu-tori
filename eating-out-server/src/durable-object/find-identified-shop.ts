import { eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { Shop } from "./list-shops";

const { lookupShops, shops } = catalogTables;

// 候補が2つ以上のときは、利用者が選ぶまで、どの店のことか決まらない
export const findIdentifiedShop = (db: CatalogDatabase, lookupId: number): Shop | undefined => {
  const [shop, ...others] = db
    .select({ id: shops.id, name: shops.name })
    .from(lookupShops)
    .innerJoin(shops, eq(shops.id, lookupShops.shopId))
    .where(eq(lookupShops.lookupId, lookupId))
    .all();
  return others.length === 0 ? shop : undefined;
};
