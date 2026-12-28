import type { IdentifiedShop } from "../domain/accept-answered-shops";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { deleteModelNames } from "./delete-model-names";
import { findShops } from "./find-shops";

const { lookupMisses, lookupShops, shopDomains, shopNames, shops } = catalogTables;

export const saveIdentifiedShops = (
  db: CatalogDatabase,
  {
    lookupId,
    words,
    identified,
  }: { lookupId: number; words: string; identified: IdentifiedShop[] },
  now: Date,
): void => {
  const [shopId, ...otherIds] = new Set(identified.map((shop) => findOrAddShop(db, shop, now)));
  if (shopId === undefined) {
    db.insert(lookupMisses).values({ lookupId, reason: "unknown_shop", missedAt: now }).run();
    return;
  }
  for (const id of [shopId, ...otherIds]) {
    db.insert(lookupShops).values({ lookupId, shopId: id }).run();
  }
  if (otherIds.length === 0 && findShops(db, words).length === 0) {
    db.insert(shopNames)
      .values({ nameKey: normalizeName(words), shopId, evidence: "model", learnedAt: now })
      .run();
  }
};

const findOrAddShop = (
  db: CatalogDatabase,
  { name, domains }: IdentifiedShop,
  learnedAt: Date,
): number => {
  const [known] = findShops(db, name, ["developer"]);
  if (known !== undefined) return known.id;
  deleteModelNames(db, [name]);
  const { id: shopId } = db.insert(shops).values({ name }).returning().get();
  for (const domain of domains) {
    db.insert(shopDomains).values({ shopId, domain, evidence: "model", learnedAt }).run();
  }
  return shopId;
};
