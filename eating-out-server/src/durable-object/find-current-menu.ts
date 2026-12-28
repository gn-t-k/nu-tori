import { desc, eq, isNull, and } from "drizzle-orm";
import type { OfficialUrl } from "../domain/parse-official-url";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checks, menuRetractions, menus } = catalogTables;

export type CurrentMenu = {
  menuId: number;
  contentHash: string;
  checkId: number;
  sourceUrl: OfficialUrl;
  checkedAt: Date;
};

export const findCurrentMenu = (db: CatalogDatabase, shopId: number): CurrentMenu | undefined =>
  db
    .select({
      menuId: checkConfirmations.menuId,
      contentHash: menus.contentHash,
      checkId: checkConfirmations.checkId,
      sourceUrl: checks.sourceUrl,
      checkedAt: checkConfirmations.confirmedAt,
    })
    .from(checkConfirmations)
    .innerJoin(checks, eq(checks.id, checkConfirmations.checkId))
    .innerJoin(menus, eq(menus.id, checkConfirmations.menuId))
    .leftJoin(menuRetractions, eq(menuRetractions.menuId, checkConfirmations.menuId))
    .where(and(eq(checkConfirmations.shopId, shopId), isNull(menuRetractions.menuId)))
    .orderBy(desc(checkConfirmations.confirmedAt), desc(checkConfirmations.checkId))
    .limit(1)
    .get();
