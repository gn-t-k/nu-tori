import { and, count, eq, gte } from "drizzle-orm";
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { aiCalls } = catalogTables;

export const countCallsToday = (db: CatalogDatabase, now: Date): number =>
  db
    .select({ count: count() })
    .from(aiCalls)
    .where(and(eq(aiCalls.purpose, "identify_shop"), gte(aiCalls.calledAt, startDayInJapan(now))))
    .get()?.count ?? 0;
