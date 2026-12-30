import { count, gte } from "drizzle-orm";
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { searches } = catalogTables;

export const countSearchesToday = (db: CatalogDatabase, now: Date): number =>
  db
    .select({ count: count() })
    .from(searches)
    .where(gte(searches.startedAt, startDayInJapan(now)))
    .get()?.count ?? 0;
