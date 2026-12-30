import { and, eq } from "drizzle-orm";
import { match } from "ts-pattern";
import { isRememberedRow, type MenuCheck } from "../domain/check-menu-rows";
import { normalizeName } from "../domain/normalize-name";
import type { Domain } from "../domain/parse-domain";
import { readerVersion } from "../domain/reader-version";
import type { RegisterAnswer, Registration } from "../domain/registration";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { type CheckedMenu, confirmCheckedMenu } from "./confirm-checked-menu";
import { deleteModelNames } from "./delete-model-names";
import { deleteModelShop } from "./delete-model-shop";
import { findNameConflict } from "./find-name-conflict";
import { findShopByFormalName } from "./find-shops";
import { findUnconfirmedReplacement } from "./find-unconfirmed-replacement";
import { isRetracted } from "./is-retracted";
import { listShops } from "./list-shops";

const { checkFailures, checkRejectedContents, checks, shopDomains, shopNames, shops } =
  catalogTables;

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
  if (isRegistrationRetracted(db, registration)) {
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
    .with(
      { result: "rejected" },
      ({ result: _result, rejection, unreadLines: _unreadLines, ...report }): RegisterAnswer => {
        db.insert(checkFailures).values({ checkId, reason: "value_rejected", failedAt: now }).run();
        db.insert(checkRejectedContents).values({ checkId, contentHash, readerVersion }).run();
        return { result: "table_rejected", rejection, ...report };
      },
    )
    .with({ result: "accepted" }, (check): RegisterAnswer => {
      const { result: _result, items, unreadLines: _unreadLines, ...report } = check;
      const menu = toCheckedMenu(contentHash, check);
      return {
        result: "registered",
        menu: confirmCheckedMenu(db, { checkId, shopId, menu }, now),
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

const isRegistrationRetracted = (
  db: CatalogDatabase,
  { shop, contentHash, check }: CheckedRegistration,
): boolean => {
  const shopId = findShopByFormalName(db, shop)?.id;
  return (
    shopId !== undefined &&
    check.result === "accepted" &&
    isRetracted(db, shopId, toCheckedMenu(contentHash, check))
  );
};

const toCheckedMenu = (
  contentHash: string,
  { items, rejectedRows }: Extract<MenuCheck, { result: "accepted" }>,
): CheckedMenu => ({
  contentHash,
  items,
  rememberedRows: rejectedRows.filter(isRememberedRow),
  pages: [],
});
