import { and, eq, inArray } from "drizzle-orm";
import { normalizeName } from "../domain/normalize-name";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { shopNames } = catalogTables;

export const deleteModelNames = (db: CatalogDatabase, names: readonly string[]): void => {
  db.delete(shopNames)
    .where(
      and(eq(shopNames.evidence, "model"), inArray(shopNames.nameKey, names.map(normalizeName))),
    )
    .run();
};
