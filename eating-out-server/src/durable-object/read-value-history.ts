import { and, asc, eq, isNull } from "drizzle-orm";
import type { ReadMenu } from "../domain/compute-value-dates";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { menuItems, menuItemSizes, menuRetractions, menus } = catalogTables;

// 取り消していない表を、読んだ順に並べる
export const readValueHistory = (db: CatalogDatabase, shopId: number): ReadMenu[] => {
  const sizesByMenu = Map.groupBy(
    db
      .select({ menuId: menuItems.menuId, name: menuItems.name, value: menuItemSizes })
      .from(menuItemSizes)
      .innerJoin(menuItems, eq(menuItems.id, menuItemSizes.menuItemId))
      .innerJoin(menus, eq(menus.id, menuItems.menuId))
      .where(eq(menus.shopId, shopId))
      .all(),
    ({ menuId }) => menuId,
  );
  return db
    .select({ id: menus.id, readAt: menus.readAt })
    .from(menus)
    .leftJoin(menuRetractions, eq(menuRetractions.menuId, menus.id))
    .where(and(eq(menus.shopId, shopId), isNull(menuRetractions.menuId)))
    .orderBy(asc(menus.readAt), asc(menus.id))
    .all()
    .map(({ id, readAt }) => ({
      readAt,
      sizes: (sizesByMenu.get(id) ?? []).map(({ name, value }) => ({
        name,
        size: value.size,
        values: [value.energyKcal, value.proteinG, value.fatG, value.carbohydrateG, value.saltG],
      })),
    }));
};
