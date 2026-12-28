import { desc, eq, isNull, and } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checks, menuRetractions } = catalogTables;

export type CurrentMenu = { menuId: number; sourceUrl: string; checkedAt: Date };

// 今の表は、取り消していない表のうち、最後に確かめたもの
export const findCurrentMenu = (db: CatalogDatabase, shopId: number): CurrentMenu | undefined =>
  db
    .select({
      menuId: checkConfirmations.menuId,
      sourceUrl: checks.sourceUrl,
      checkedAt: checkConfirmations.confirmedAt,
    })
    .from(checkConfirmations)
    .innerJoin(checks, eq(checks.id, checkConfirmations.checkId))
    .leftJoin(menuRetractions, eq(menuRetractions.menuId, checkConfirmations.menuId))
    .where(and(eq(checkConfirmations.shopId, shopId), isNull(menuRetractions.menuId)))
    .orderBy(desc(checkConfirmations.confirmedAt), desc(checkConfirmations.checkId))
    .limit(1)
    .get();
