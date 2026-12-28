import { desc, eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checks } = catalogTables;

export const findLastCheck = (
  db: CatalogDatabase,
  shopId: number,
): { id: number; sourceUrl: string } | undefined =>
  db
    .select({ id: checks.id, sourceUrl: checks.sourceUrl })
    .from(checks)
    .where(eq(checks.shopId, shopId))
    .orderBy(desc(checks.id))
    .limit(1)
    .get();
