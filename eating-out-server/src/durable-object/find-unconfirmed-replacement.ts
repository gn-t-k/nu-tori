import { keepsEnoughItems } from "../domain/keeps-enough-items";
import type { MenuItem } from "../domain/menu";
import type { OfficialUrl } from "../domain/parse-official-url";
import type { UnconfirmedReplacement } from "../domain/registration";
import type { CatalogDatabase } from "./catalog-database";
import { findCurrentMenu } from "./find-current-menu";
import { findShopByFormalName } from "./find-shops";
import { readMenu } from "./read-menu";

export const findUnconfirmedReplacement = (
  db: CatalogDatabase,
  { shop, url, items }: { shop: string; url: OfficialUrl; items: readonly MenuItem[] },
): UnconfirmedReplacement | undefined => {
  const shopId = findShopByFormalName(db, shop)?.id;
  const menu = shopId === undefined ? undefined : findCurrentMenu(db, shopId);
  if (menu === undefined) return undefined;
  const { items: currentItems } = readMenu(db, menu.menuId);
  const current = { itemCount: currentItems.length, url: menu.sourceUrl };
  const next = { itemCount: items.length, url };
  return next.url === current.url && keepsEnoughItems({ current: currentItems, next: items })
    ? undefined
    : { reason: "unconfirmed_replacement", current, next };
};
