import { and, eq, isNull } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { lookupMisses, lookups, lookupShops } = catalogTables;

export type StartedLookup = { lookupId: number; startedAt: number };

// 忘れさせた記録の id は、別の呼び名の記録に使い回されるので、始めた時刻まで照らす
export const findUnfinishedLookupWords = (
  db: CatalogDatabase,
  { lookupId, startedAt }: StartedLookup,
): string | undefined =>
  db
    .select({ words: lookups.words })
    .from(lookups)
    .leftJoin(lookupShops, eq(lookupShops.lookupId, lookups.id))
    .leftJoin(lookupMisses, eq(lookupMisses.lookupId, lookups.id))
    .where(
      and(
        eq(lookups.id, lookupId),
        eq(lookups.startedAt, new Date(startedAt)),
        isNull(lookupShops.lookupId),
        isNull(lookupMisses.lookupId),
      ),
    )
    .get()?.words ?? undefined;
