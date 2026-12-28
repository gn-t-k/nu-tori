import { and, eq } from "drizzle-orm";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { lookups } = catalogTables;

export type StartedLookup = { lookupId: number; words: string };

// 消した記録の id は、別の呼び名の記録に使い回される
export const isLookupForgotten = (
  db: CatalogDatabase,
  { lookupId, words }: StartedLookup,
): boolean =>
  db
    .select()
    .from(lookups)
    .where(and(eq(lookups.id, lookupId), eq(lookups.nameKey, normalizeName(words))))
    .get() === undefined;
