import { eq, inArray } from "drizzle-orm";
import type { ForgetNameAnswer } from "../domain/forget-name-answer";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { deleteModelShop } from "./delete-model-shop";
import { findShopByFormalName } from "./find-shops";
import { listShopsWithDomain } from "./list-shops";

const { lookupMisses, lookups, menus, shopNames } = catalogTables;

export const forgetName = (db: CatalogDatabase, name: string): ForgetNameAnswer => {
  const shop = findShopByFormalName(db, name);
  if (shop !== undefined && !isAddedByModel(db, shop.id)) {
    return { result: "refused", reason: "formal_name" };
  }
  const nameKey = normalizeName(name);
  const isKnownAs = eq(shopNames.nameKey, nameKey);
  const known = db.select().from(shopNames).where(isKnownAs).get();
  if (known?.evidence === "developer") return { result: "refused", reason: "registered_name" };
  if (shop !== undefined) deleteModelShop(db, shop.id);
  db.delete(shopNames).where(isKnownAs).run();
  const lookupIds = db.select({ id: lookups.id }).from(lookups).where(eq(lookups.nameKey, nameKey));
  db.delete(lookupMisses).where(inArray(lookupMisses.lookupId, lookupIds)).run();
  const forgotten = db.delete(lookups).where(eq(lookups.nameKey, nameKey)).returning().all();
  return shop === undefined && known === undefined && forgotten.length === 0
    ? { result: "unknown_name" }
    : { result: "forgotten" };
};

const isAddedByModel = (db: CatalogDatabase, shopId: number): boolean =>
  !listShopsWithDomain(db, ["developer"]).some(({ id }) => id === shopId) &&
  db.select().from(menus).where(eq(menus.shopId, shopId)).get() === undefined;
