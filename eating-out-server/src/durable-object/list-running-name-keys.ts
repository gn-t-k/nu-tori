import { and, eq, gt, isNull } from "drizzle-orm";
import { computeRunningSince } from "../domain/compute-running-since";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { lookupMisses, lookups, lookupShops } = catalogTables;

export const listRunningNameKeys = (db: CatalogDatabase, now: Date): string[] =>
  db
    .select({ nameKey: lookups.nameKey })
    .from(lookups)
    .leftJoin(lookupShops, eq(lookupShops.lookupId, lookups.id))
    .leftJoin(lookupMisses, eq(lookupMisses.lookupId, lookups.id))
    .where(
      and(
        gt(lookups.startedAt, computeRunningSince(now)),
        isNull(lookupShops.lookupId),
        isNull(lookupMisses.lookupId),
      ),
    )
    .all()
    .map(({ nameKey }) => nameKey);
