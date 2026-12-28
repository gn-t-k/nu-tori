import { and, eq, inArray } from "drizzle-orm";
import { normalizeName } from "../domain/normalize-name";
import type { NameConflict } from "../domain/registration";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findShopByFormalName } from "./find-shops";
import { listShopsWithDomain } from "./list-shops";

const { shopNames } = catalogTables;

export const findNameConflict = (
  db: CatalogDatabase,
  { shop, calledNames }: { shop: string; calledNames: readonly string[] },
): NameConflict | undefined => {
  const ownId = findShopByFormalName(db, shop)?.id;
  const nameByKey = new Map([shop, ...calledNames].map((name) => [normalizeName(name), name]));
  const called = db
    .select({ key: shopNames.nameKey, shopId: shopNames.shopId })
    .from(shopNames)
    .where(
      and(eq(shopNames.evidence, "developer"), inArray(shopNames.nameKey, [...nameByKey.keys()])),
    )
    .all();
  const formal = listShopsWithDomain(db, ["developer"]).map(({ id, name }) => ({
    key: normalizeName(name),
    shopId: id,
  }));
  const names = [...nameByKey].flatMap(([key, name]) =>
    [...called, ...formal].some((other) => other.key === key && other.shopId !== ownId)
      ? [name]
      : [],
  );
  return names.length === 0 ? undefined : { reason: "name_of_another_shop", names };
};
