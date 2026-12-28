import { eq } from "drizzle-orm";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { listShops, type Shop } from "./list-shops";

const { shopNames } = catalogTables;

// 別の店の値を返さないよう、正式な名前と呼び名が違う店に当たるときも、店を決めない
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
