import { and, asc, count, eq, gte, isNull, lt } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { searchPageReadings, searchPages } = catalogTables;

export const pagesPerBatch = 10;

export type SearchPage = { position: number; url: string };

export const listUnreadPages = (
  db: CatalogDatabase,
  searchId: number,
  batch: number,
): SearchPage[] =>
  db
    .select({ position: searchPages.position, url: searchPages.url })
    .from(searchPages)
    .leftJoin(searchPageReadings, isReadingOfPage)
    .where(
      and(
        eq(searchPages.searchId, searchId),
        gte(searchPages.position, batch * pagesPerBatch),
        lt(searchPages.position, (batch + 1) * pagesPerBatch),
        isNull(searchPageReadings.position),
      ),
    )
    .orderBy(asc(searchPages.position))
    .all();

export const countUnreadBatches = (db: CatalogDatabase, searchId: number): number => {
  const unread = db
    .select({ count: count() })
    .from(searchPages)
    .leftJoin(searchPageReadings, isReadingOfPage)
    .where(and(eq(searchPages.searchId, searchId), isNull(searchPageReadings.position)))
    .get();
  return Math.ceil((unread?.count ?? 0) / pagesPerBatch);
};

const isReadingOfPage = and(
  eq(searchPageReadings.searchId, searchPages.searchId),
  eq(searchPageReadings.position, searchPages.position),
);
