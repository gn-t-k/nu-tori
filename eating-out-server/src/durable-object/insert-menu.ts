import type { RememberedRow } from "../domain/check-menu-rows";
import type { MenuItem } from "../domain/menu";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { menuItemSizeNutrients, menuItemSizes, menuItems, menuPages, menuRejectedSizes, menus } =
  catalogTables;

export type MenuPage = { url: string; contentHash: string | null };

// Durable Object の SQLite は、1つの文に渡せる値が100個までなので、行ごとに書く
export const insertMenu = (
  db: CatalogDatabase,
  {
    items,
    rememberedRows,
    pages,
    ...menu
  }: Omit<typeof menus.$inferInsert, "id"> & {
    items: readonly MenuItem[];
    rememberedRows: readonly RememberedRow[];
    pages: readonly MenuPage[];
  },
): number => {
  const { id: menuId } = db.insert(menus).values(menu).returning().get();
  for (const [position, item] of items.entries()) insertItem(db, { menuId, position, item });
  for (const { name, size, reason } of rememberedRows) {
    db.insert(menuRejectedSizes).values({ menuId, name, size, reason }).run();
  }
  for (const [position, page] of pages.entries()) {
    db.insert(menuPages)
      .values({ menuId, position, ...page })
      .run();
  }
  return menuId;
};

const insertItem = (
  db: CatalogDatabase,
  { menuId, position, item }: { menuId: number; position: number; item: MenuItem },
): void => {
  const { section, name, sizes } = item;
  const { id: menuItemId } = db
    .insert(menuItems)
    .values({ menuId, position, section, name })
    .returning()
    .get();
  for (const [sizePosition, { others, ...size }] of sizes.entries()) {
    const { id: menuItemSizeId } = db
      .insert(menuItemSizes)
      .values({
        menuItemId,
        position: sizePosition,
        size: size.size,
        energyKcal: size.kcal,
        proteinG: size.protein,
        fatG: size.fat,
        carbohydrateG: size.carbohydrate,
        saltG: size.salt,
      })
      .returning()
      .get();
    for (const { nutrient, amount, unit } of others) {
      db.insert(menuItemSizeNutrients).values({ menuItemSizeId, nutrient, amount, unit }).run();
    }
  }
};
