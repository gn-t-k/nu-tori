import { asc, eq } from "drizzle-orm";
import type { Menu } from "../domain/menu";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { menuItems, menuItemSizeNutrients, menuItemSizes, menuRejectedSizes } = catalogTables;

export const readMenu = (db: CatalogDatabase, menuId: number): Menu => {
  const nutrientsBySize = Map.groupBy(
    db
      .select({
        menuItemSizeId: menuItemSizeNutrients.menuItemSizeId,
        nutrient: menuItemSizeNutrients.nutrient,
        amount: menuItemSizeNutrients.amount,
        unit: menuItemSizeNutrients.unit,
      })
      .from(menuItemSizeNutrients)
      .innerJoin(menuItemSizes, eq(menuItemSizes.id, menuItemSizeNutrients.menuItemSizeId))
      .innerJoin(menuItems, eq(menuItems.id, menuItemSizes.menuItemId))
      .where(eq(menuItems.menuId, menuId))
      .orderBy(asc(menuItemSizeNutrients.id))
      .all(),
    ({ menuItemSizeId }) => menuItemSizeId,
  );
  const sizesByItem = Map.groupBy(
    db
      .select({ value: menuItemSizes })
      .from(menuItemSizes)
      .innerJoin(menuItems, eq(menuItems.id, menuItemSizes.menuItemId))
      .where(eq(menuItems.menuId, menuId))
      .orderBy(asc(menuItemSizes.position), asc(menuItemSizes.id))
      .all()
      .map(({ value }) => value),
    ({ menuItemId }) => menuItemId,
  );
  const items = db
    .select({ id: menuItems.id, name: menuItems.name, section: menuItems.section })
    .from(menuItems)
    .where(eq(menuItems.menuId, menuId))
    .orderBy(asc(menuItems.position), asc(menuItems.id))
    .all()
    .map(({ id, name, section }) => ({
      name,
      section,
      sizes: (sizesByItem.get(id) ?? []).map((size) => ({
        size: size.size,
        kcal: size.energyKcal,
        protein: size.proteinG,
        fat: size.fatG,
        carbohydrate: size.carbohydrateG,
        salt: size.saltG,
        others: (nutrientsBySize.get(size.id) ?? []).map(({ nutrient, amount, unit }) => ({
          nutrient,
          amount,
          unit,
        })),
      })),
    }));
  const rejectedSizes = db
    .select({ name: menuRejectedSizes.name, size: menuRejectedSizes.size })
    .from(menuRejectedSizes)
    .where(eq(menuRejectedSizes.menuId, menuId))
    .orderBy(asc(menuRejectedSizes.id))
    .all();
  return { items, rejectedSizes };
};
