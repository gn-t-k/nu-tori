import { and, count, eq, gte, isNotNull, or } from "drizzle-orm";
import { startDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { isSearchWaiting } from "./is-search-waiting";

const { searches, searchPickups } = catalogTables;

export const countSearchesToday = (db: CatalogDatabase, now: Date): number =>
  db
    .select({ count: count() })
    .from(searches)
    .leftJoin(searchPickups, eq(searchPickups.searchId, searches.id))
    .where(
      and(
        gte(searches.startedAt, startDayInJapan(now)),
        or(isNotNull(searchPickups.searchId), isSearchWaiting(now)),
      ),
    )
    .get()?.count ?? 0;
