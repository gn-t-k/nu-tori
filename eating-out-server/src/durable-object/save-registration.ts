import { and, eq } from "drizzle-orm";
import { match } from "ts-pattern";
import { isRememberedRow, type MenuCheck, type RememberedRow } from "../domain/check-menu-rows";
import type { Menu, MenuItem } from "../domain/menu";
import { normalizeName } from "../domain/normalize-name";
import type { Domain } from "../domain/parse-domain";
import { readerVersion } from "../domain/reader-version";
import type { RegisterAnswer, Registration } from "../domain/registration";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { deleteModelNames } from "./delete-model-names";
import { deleteModelShop } from "./delete-model-shop";
import { findCurrentMenu } from "./find-current-menu";
import { findNameConflict } from "./find-name-conflict";
import { findShopByFormalName } from "./find-shops";
import { insertMenu } from "./insert-menu";
import { listShops } from "./list-shops";
import { readMenu } from "./read-menu";

const {
  checkConfirmations,
  checkFailures,
  checkRejectedContents,
  checks,
  menus,
  shopDomains,
  shopNames,
  shops,
} = catalogTables;

export type CheckedRegistration = Pick<
  Registration,
  "shop" | "calledNames" | "url" | "contentHash"
> & { domains: Domain[]; passedHosts: string[]; startedAt: Date; check: MenuCheck };

export const saveRegistration = (
  db: CatalogDatabase,
  registration: CheckedRegistration,
  now: Date,
): RegisterAnswer => {
  const conflict = findNameConflict(db, registration);
  if (conflict !== undefined) return { result: "refused", failure: conflict };
  takeNamesFromModel(db, registration);
  const shopId = saveShop(db, registration, now);
  const { id: checkId } = db
    .insert(checks)
    .values({ shopId, sourceUrl: registration.url, startedAt: registration.startedAt })
    .returning()
    .get();
  const { contentHash } = registration;
  return match(registration.check)
    .with({ result: "rejected" }, ({ rejection, rejectedRows }): RegisterAnswer => {
      db.insert(checkFailures).values({ checkId, reason: "value_rejected", failedAt: now }).run();
      db.insert(checkRejectedContents).values({ checkId, contentHash, readerVersion }).run();
      return { result: "table_rejected", rejection, rejectedRows };
    })
    .with({ result: "accepted" }, ({ items, rejectedRows }): RegisterAnswer => {
      const menu = { contentHash, items, rememberedRows: rejectedRows.filter(isRememberedRow) };
      const sameMenuId = findSameCurrentMenu(db, shopId, menu);
      const menuId = sameMenuId ?? insertMenu(db, { ...menu, shopId, readAt: now });
      db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
      return {
        result: "registered",
        menu: sameMenuId === undefined ? "added" : "unchanged",
        savedSizeCount: items.reduce((count, { sizes }) => count + sizes.length, 0),
        rejectedRows,
      };
    })
    .exhaustive();
};

const takeNamesFromModel = (
  db: CatalogDatabase,
  { shop, calledNames }: Pick<CheckedRegistration, "shop" | "calledNames">,
): void => {
  deleteModelNames(db, [shop, ...calledNames]);
  const ownKey = normalizeName(shop);
  const calledKeys = calledNames.map(normalizeName).filter((key) => key !== ownKey);
  for (const { id, name } of listShops(db)) {
    if (calledKeys.includes(normalizeName(name))) deleteModelShop(db, id);
  }
};

const saveShop = (
  db: CatalogDatabase,
  { shop, domains, calledNames }: CheckedRegistration,
  learnedAt: Date,
): number => {
  const { id: shopId } =
    findShopByFormalName(db, shop) ?? db.insert(shops).values({ name: shop }).returning().get();
  db.delete(shopDomains)
    .where(and(eq(shopDomains.shopId, shopId), eq(shopDomains.evidence, "model")))
    .run();
  for (const domain of domains) {
    db.insert(shopDomains)
      .values({ shopId, domain, evidence: "developer", learnedAt })
      .onConflictDoNothing()
      .run();
  }
  for (const name of calledNames) {
    db.insert(shopNames)
      .values({ nameKey: normalizeName(name), shopId, evidence: "developer", learnedAt })
      .onConflictDoNothing()
      .run();
  }
  return shopId;
};

const findSameCurrentMenu = (
  db: CatalogDatabase,
  shopId: number,
  checked: { contentHash: string; items: MenuItem[]; rememberedRows: RememberedRow[] },
): number | undefined => {
  const current = findCurrentMenu(db, shopId);
  if (current === undefined) return undefined;
  const { menuId } = current;
  const saved = db
    .select({ contentHash: menus.contentHash })
    .from(menus)
    .where(eq(menus.id, menuId))
    .get();
  const isSame =
    saved?.contentHash === checked.contentHash &&
    writeMenuKey(readMenu(db, menuId)) ===
      writeMenuKey({ items: checked.items, rejectedSizes: checked.rememberedRows });
  return isSame ? menuId : undefined;
};

const writeMenuKey = ({ items, rejectedSizes }: Menu): string =>
  JSON.stringify([
    items.map(({ section, name, sizes }) => [
      section,
      name,
      sizes.map(({ size, kcal, protein, fat, carbohydrate, salt, others }) => [
        [size, kcal, protein, fat, carbohydrate, salt],
        others.map(({ nutrient, amount, unit }) => [nutrient, amount, unit]),
      ]),
    ]),
    rejectedSizes.map(({ name, size }) => [name, size]),
  ]);
