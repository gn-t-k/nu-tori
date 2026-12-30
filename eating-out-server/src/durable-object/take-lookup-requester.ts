import { and, eq, inArray } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { StartedLookup } from "./find-unfinished-name-key";

const { lookupRequesters, lookups } = catalogTables;

export const takeLookupRequester = (
  db: CatalogDatabase,
  { lookupId, startedAt }: StartedLookup,
): string | undefined =>
  db
    .delete(lookupRequesters)
    .where(
      inArray(
        lookupRequesters.lookupId,
        db
          .select({ id: lookups.id })
          .from(lookups)
          .where(and(eq(lookups.id, lookupId), eq(lookups.startedAt, new Date(startedAt)))),
      ),
    )
    .returning()
    .get()?.requester;
