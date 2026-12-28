import { asc, desc, eq } from "drizzle-orm";
import type { LookupOutcome } from "../domain/compose-answer-from-lookups";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { lookupMisses, lookups, lookupShops, shops } = catalogTables;

export const listLookupOutcomes = (db: CatalogDatabase, nameKey: string): LookupOutcome[] => {
  const shopsByLookup = Map.groupBy(
    db
      .select({ lookupId: lookupShops.lookupId, name: shops.name })
      .from(lookupShops)
      .innerJoin(lookups, eq(lookups.id, lookupShops.lookupId))
      .innerJoin(shops, eq(shops.id, lookupShops.shopId))
      .where(eq(lookups.nameKey, nameKey))
      .orderBy(asc(shops.id))
      .all(),
    ({ lookupId }) => lookupId,
  );
  return db
    .select({ id: lookups.id, startedAt: lookups.startedAt, miss: lookupMisses })
    .from(lookups)
    .leftJoin(lookupMisses, eq(lookupMisses.lookupId, lookups.id))
    .where(eq(lookups.nameKey, nameKey))
    .orderBy(desc(lookups.id))
    .all()
    .map(({ id, startedAt, miss }) => {
      const identified = shopsByLookup.get(id);
      return identified === undefined
        ? {
            result: "missed",
            reason: miss?.reason ?? "interrupted",
            missedAt: miss?.missedAt ?? startedAt,
          }
        : { result: "identified", shops: identified.map(({ name }) => name) };
    });
};
