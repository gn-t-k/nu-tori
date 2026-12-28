import { and, desc, eq } from "drizzle-orm";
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
import { findUnconfirmedReplacement } from "./find-unconfirmed-replacement";
import { insertMenu } from "./insert-menu";
import { listShops } from "./list-shops";
import { readMenu } from "./read-menu";

const {
  checkConfirmations,
  checkFailures,
  checkRejectedContents,
  checks,
  menuRetractions,
  menus,
  shopDomains,
  shopNames,
  shops,
} = catalogTables;

export type CheckedRegistration = Pick<
  Registration,
  "shop" | "calledNames" | "url" | "contentHash" | "isReplacement"
> & { domains: Domain[]; passedHosts: string[]; startedAt: Date; check: MenuCheck };

export const saveRegistration = (
  db: CatalogDatabase,
  registration: CheckedRegistration,
  now: Date,
): RegisterAnswer => {
  const conflict = findNameConflict(db, registration);
  if (conflict !== undefined) return { result: "refused", failure: conflict };
  if (isRetracted(db, registration)) {
    return { result: "refused", failure: { reason: "retracted" } };
  }
  if (registration.check.result === "accepted" && !registration.isReplacement) {
    const { shop, url, check } = registration;
    const failure = findUnconfirmedReplacement(db, { shop, url, items: check.items });
    if (failure !== undefined) return { result: "refused", failure };
  }
  takeNamesFromModel(db, registration);
  const shopId = saveShop(db, registration, now);
  const { id: checkId } = db
    .insert(checks)
    .values({ shopId, sourceUrl: registration.url, startedAt: registration.startedAt })
    .returning()
    .get();
  const { contentHash } = registration;
  return match(registration.check)
    .with({ result: "rejected" }, ({ result: _result, rejection, ...report }): RegisterAnswer => {
      db.insert(checkFailures).values({ checkId, reason: "value_rejected", failedAt: now }).run();
      db.insert(checkRejectedContents).values({ checkId, contentHash, readerVersion }).run();
      return { result: "table_rejected", rejection, ...report };
    })
    .with({ result: "accepted" }, (check): RegisterAnswer => {
      const { result: _result, items, ...report } = check;
      const menu = toCheckedMenu(contentHash, check);
      const sameMenuId = findSameCurrentMenu(db, shopId, menu);
      const menuId = sameMenuId ?? insertMenu(db, { ...menu, shopId, readAt: now });
      db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
      return {
        result: "registered",
        menu: sameMenuId === undefined ? "added" : "unchanged",
        savedSizeCount: items.reduce((count, { sizes }) => count + sizes.length, 0),
        ...report,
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
  checked: CheckedMenu,
): number | undefined => {
  const current = findCurrentMenu(db, shopId);
  return current !== undefined && isSameMenu(db, current, checked) ? current.menuId : undefined;
};

const isRetracted = (
  db: CatalogDatabase,
  { shop, contentHash, check }: CheckedRegistration,
): boolean => {
  const shopId = findShopByFormalName(db, shop)?.id;
  if (shopId === undefined || check.result === "rejected") return false;
  const lastRetracted = db
    .select({ menuId: menus.id, contentHash: menus.contentHash })
    .from(menuRetractions)
    .innerJoin(menus, eq(menus.id, menuRetractions.menuId))
    .where(and(eq(menus.shopId, shopId), eq(menus.contentHash, contentHash)))
    .orderBy(desc(menus.id))
    .limit(1)
    .get();
  return (
    lastRetracted !== undefined && isSameMenu(db, lastRetracted, toCheckedMenu(contentHash, check))
  );
};

type CheckedMenu = { contentHash: string; items: MenuItem[]; rememberedRows: RememberedRow[] };

const toCheckedMenu = (
  contentHash: string,
  { items, rejectedRows }: Extract<MenuCheck, { result: "accepted" }>,
): CheckedMenu => ({ contentHash, items, rememberedRows: rejectedRows.filter(isRememberedRow) });

const isSameMenu = (
  db: CatalogDatabase,
  { menuId, contentHash }: { menuId: number; contentHash: string },
  checked: CheckedMenu,
): boolean =>
  contentHash === checked.contentHash &&
  writeMenuKey(readMenu(db, menuId)) ===
    writeMenuKey({ items: checked.items, rejectedSizes: checked.rememberedRows });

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
