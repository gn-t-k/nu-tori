import { desc, eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checkConfirmations, checks, menuRetractions } = catalogTables;

export type LastConfirmation = { checkId: number; sourceUrl: string; retractedAt: Date | null };

export const findLastConfirmation = (
  db: CatalogDatabase,
  shopId: number,
): LastConfirmation | undefined =>
  db
    .select({
      checkId: checkConfirmations.checkId,
      sourceUrl: checks.sourceUrl,
      retractedAt: menuRetractions.retractedAt,
    })
    .from(checkConfirmations)
    .innerJoin(checks, eq(checks.id, checkConfirmations.checkId))
    .leftJoin(menuRetractions, eq(menuRetractions.menuId, checkConfirmations.menuId))
    .where(eq(checkConfirmations.shopId, shopId))
    .orderBy(desc(checkConfirmations.confirmedAt), desc(checkConfirmations.checkId))
    .limit(1)
    .get();
