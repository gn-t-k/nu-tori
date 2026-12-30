import type { RememberedRow } from "../domain/check-menu-rows";
import type { Menu, MenuItem } from "../domain/menu";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { findCurrentMenu } from "./find-current-menu";
import { insertMenu, type MenuPage } from "./insert-menu";
import { readMenu } from "./read-menu";

const { checkConfirmations } = catalogTables;

export type CheckedMenu = {
  contentHash: string;
  items: MenuItem[];
  rememberedRows: RememberedRow[];
  pages: MenuPage[];
};

export const confirmCheckedMenu = (
  db: CatalogDatabase,
  { checkId, shopId, menu }: { checkId: number; shopId: number; menu: CheckedMenu },
  now: Date,
): "added" | "unchanged" => {
  const current = findCurrentMenu(db, shopId);
  const sameMenuId =
    current !== undefined && isSameMenu(db, current, menu) ? current.menuId : undefined;
  const menuId = sameMenuId ?? insertMenu(db, { ...menu, shopId, readAt: now });
  db.insert(checkConfirmations).values({ checkId, shopId, menuId, confirmedAt: now }).run();
  return sameMenuId === undefined ? "added" : "unchanged";
};

export const isSameMenu = (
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
