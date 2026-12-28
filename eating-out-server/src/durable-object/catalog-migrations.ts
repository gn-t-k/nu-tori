import createCatalogTables from "../../migrations/catalog/0001_create_catalog_tables.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const catalogMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createCatalogTables },
];
