import { and, desc, eq, isNull, ne } from "drizzle-orm";
import type { OfficialUrl } from "../domain/parse-official-url";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checks, menuRetractions, menus } = catalogTables;

export type CurrentMenu = {
  menuId: number;
  contentHash: string;
  sourceUrl: OfficialUrl;
  registeredAt: Date;
  checkedAt: Date;
};

export const findCurrentMenu = (
  db: CatalogDatabase,
  shopId: number,
  retractingMenuId?: number,
): CurrentMenu | undefined =>
  db
    .select({
      menuId: checkConfirmations.menuId,
      contentHash: menus.contentHash,
      sourceUrl: checks.sourceUrl,
      registeredAt: menus.readAt,
      checkedAt: checkConfirmations.confirmedAt,
    })
    .from(checkConfirmations)
    .innerJoin(checks, eq(checks.id, checkConfirmations.checkId))
    .innerJoin(menus, eq(menus.id, checkConfirmations.menuId))
    .leftJoin(menuRetractions, eq(menuRetractions.menuId, checkConfirmations.menuId))
    .where(
      and(
        eq(checkConfirmations.shopId, shopId),
        isNull(menuRetractions.menuId),
        retractingMenuId === undefined ? undefined : ne(menus.id, retractingMenuId),
      ),
    )
    .orderBy(desc(checkConfirmations.confirmedAt), desc(checkConfirmations.checkId))
    .limit(1)
    .get();
