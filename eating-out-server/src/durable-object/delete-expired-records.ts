import { inArray, lte, ne, notInArray, and } from "drizzle-orm";
import { computeRunningSince } from "../domain/compute-running-since";
import { lookupRetentionDays } from "../domain/lookup-retention-days";
import { toDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { lookupMisses, lookupRequesters, lookups, lookupShops, requesterStarts } = catalogTables;

// 返り値は、まだ期限の来ていない、あとで消すものが残っているか
export const deleteExpiredRecords = (db: CatalogDatabase, now: Date): boolean => {
  const listLookupIds = (startedUntil: Date) =>
    db.select({ id: lookups.id }).from(lookups).where(lte(lookups.startedAt, startedUntil));
  db.delete(requesterStarts)
    .where(ne(requesterStarts.startedOn, toDayInJapan(now)))
    .run();
  db.delete(lookupRequesters)
    .where(inArray(lookupRequesters.lookupId, listLookupIds(computeRunningSince(now))))
    .run();
  const isWithoutShop = notInArray(
    lookups.id,
    db.select({ id: lookupShops.lookupId }).from(lookupShops),
  );
  const isExpired = and(
    lte(lookups.startedAt, new Date(now.getTime() - lookupRetentionDays * 86_400_000)),
    isWithoutShop,
  );
  db.delete(lookupMisses)
    .where(
      inArray(lookupMisses.lookupId, db.select({ id: lookups.id }).from(lookups).where(isExpired)),
    )
    .run();
  db.delete(lookups).where(isExpired).run();
  return (
    db.select().from(requesterStarts).get() !== undefined ||
    db.select().from(lookups).where(isWithoutShop).get() !== undefined
  );
};
