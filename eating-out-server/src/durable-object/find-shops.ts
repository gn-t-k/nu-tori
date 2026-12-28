import { and, eq, inArray } from "drizzle-orm";
import { type Evidence, evidences } from "../domain/evidence";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { listShops, type Shop } from "./list-shops";

const { shopNames } = catalogTables;

export const findShops = (
  db: CatalogDatabase,
  words: string,
  calledNameEvidences: readonly Evidence[] = evidences,
): Shop[] => {
  const nameKey = normalizeName(words);
  const calledShopIds = db
    .select({ shopId: shopNames.shopId })
    .from(shopNames)
    .where(and(eq(shopNames.nameKey, nameKey), inArray(shopNames.evidence, calledNameEvidences)))
    .all()
    .map(({ shopId }) => shopId);
  return listShops(db).filter(
    ({ id, name }) => normalizeName(name) === nameKey || calledShopIds.includes(id),
  );
};

export const findShopByFormalName = (db: CatalogDatabase, formalName: string): Shop | undefined =>
  listShops(db).find(({ name }) => normalizeName(name) === normalizeName(formalName));
