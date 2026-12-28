import { and, count, eq } from "drizzle-orm";
import type { MenuOutline, RetractAnswer } from "../domain/retract-answer";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { type CurrentMenu, findCurrentMenu } from "./find-current-menu";
import { findShops } from "./find-shops";

const { menuItems, menuRetractions, menus } = catalogTables;

export const retractMenu = (
  db: CatalogDatabase,
  { shop: words, isPreview }: { shop: string; isPreview: boolean },
  now: Date,
): RetractAnswer => {
  const [shop] = findShops(db, words, ["developer"]);
  if (shop === undefined) return { result: "unknown_shop" };
  const current = findCurrentMenu(db, shop.id);
  if (current === undefined) return { result: "no_menu", shop: shop.name };
  const next = findCurrentMenu(db, shop.id, current.contentHash);
  if (!isPreview) {
    const sameContents = db
      .select({ menuId: menus.id })
      .from(menus)
      .where(and(eq(menus.shopId, shop.id), eq(menus.contentHash, current.contentHash)))
      .all();
    for (const { menuId } of sameContents) {
      db.insert(menuRetractions).values({ menuId, retractedAt: now }).onConflictDoNothing().run();
    }
  }
  return {
    result: "retracted",
    shop: shop.name,
    retracted: outlineMenu(db, current),
    next: next === undefined ? null : outlineMenu(db, next),
  };
};

const outlineMenu = (
  db: CatalogDatabase,
  { menuId, registeredAt, checkedAt }: CurrentMenu,
): MenuOutline => ({
  registeredAt: registeredAt.toISOString(),
  checkedAt: checkedAt.toISOString(),
  itemCount:
    db.select({ count: count() }).from(menuItems).where(eq(menuItems.menuId, menuId)).get()
      ?.count ?? 0,
});
