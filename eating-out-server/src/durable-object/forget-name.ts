import { eq, inArray } from "drizzle-orm";
import type { ForgetNameAnswer } from "../domain/forget-name-answer";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findShopByFormalName } from "./find-shops";

const { lookupMisses, lookups, shopNames } = catalogTables;

export const forgetName = (db: CatalogDatabase, name: string): ForgetNameAnswer => {
  if (findShopByFormalName(db, name) !== undefined) {
    return { result: "refused", reason: "formal_name" };
  }
  const nameKey = normalizeName(name);
  const isKnownAs = eq(shopNames.nameKey, nameKey);
  const known = db.select().from(shopNames).where(isKnownAs).get();
  if (known?.evidence === "developer") return { result: "refused", reason: "registered_name" };
  db.delete(shopNames).where(isKnownAs).run();
  const lookupIds = db.select({ id: lookups.id }).from(lookups).where(eq(lookups.nameKey, nameKey));
  db.delete(lookupMisses).where(inArray(lookupMisses.lookupId, lookupIds)).run();
  const forgotten = db.delete(lookups).where(eq(lookups.nameKey, nameKey)).returning().all();
  return known === undefined && forgotten.length === 0
    ? { result: "unknown_name" }
    : { result: "forgotten" };
};
