import { eq } from "drizzle-orm";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { listShops, type Shop } from "./list-shops";

const { shopNames } = catalogTables;

export const findShop = (db: CatalogDatabase, words: string): Shop | undefined => {
  const nameKey = normalizeName(words);
  const calledShopIds = db
    .select({ shopId: shopNames.shopId })
    .from(shopNames)
    .where(eq(shopNames.nameKey, nameKey))
    .all()
    .map(({ shopId }) => shopId);
  const [shop, ...others] = listShops(db).filter(
    ({ id, name }) => normalizeName(name) === nameKey || calledShopIds.includes(id),
  );
  return others.length === 0 ? shop : undefined;
};

export const findShopByFormalName = (db: CatalogDatabase, formalName: string): Shop | undefined =>
  listShops(db).find(({ name }) => normalizeName(name) === normalizeName(formalName));
