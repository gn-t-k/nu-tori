import createCatalogTables from "../../migrations/catalog/0001_create_catalog_tables.sql";
import createLookupTables from "../../migrations/catalog/0002_create_lookup_tables.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const catalogMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createCatalogTables },
  { version: 2, sql: createLookupTables },
];
