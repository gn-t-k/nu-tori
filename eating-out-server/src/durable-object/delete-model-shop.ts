import { eq, inArray } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { deleteShopValues } from "./delete-shop-values";

const { lookups, lookupShops, shopDomains, shopNames, shops } = catalogTables;

export const deleteModelShop = (db: CatalogDatabase, shopId: number): void => {
  const identifyingLookupIds = db
    .select({ id: lookupShops.lookupId })
    .from(lookupShops)
    .where(eq(lookupShops.shopId, shopId));
  db.delete(lookups).where(inArray(lookups.id, identifyingLookupIds)).run();
  deleteShopValues(db, shopId);
  db.delete(shopNames).where(eq(shopNames.shopId, shopId)).run();
  db.delete(shopDomains).where(eq(shopDomains.shopId, shopId)).run();
  db.delete(shops).where(eq(shops.id, shopId)).run();
};
