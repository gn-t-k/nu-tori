import createCatalogTables from "../../migrations/catalog/0001_create_catalog_tables.sql";
import createLookupTables from "../../migrations/catalog/0002_create_lookup_tables.sql";
import indexChecksStartedAt from "../../migrations/catalog/0003_index_checks_started_at.sql";
import addLookupWords from "../../migrations/catalog/0004_add_lookup_words.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const catalogMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createCatalogTables },
  { version: 2, sql: createLookupTables },
  { version: 3, sql: indexChecksStartedAt },
  { version: 4, sql: addLookupWords },
];
