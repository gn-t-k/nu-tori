import createCatalogTables from "../../migrations/catalog/0001_create_catalog_tables.sql";
import createLookupTables from "../../migrations/catalog/0002_create_lookup_tables.sql";
import indexStartedAt from "../../migrations/catalog/0003_index_started_at.sql";
import createResearchTables from "../../migrations/catalog/0004_create_research_tables.sql";
import createSearchPickups from "../../migrations/catalog/0005_create_search_pickups.sql";
import createRequesterTables from "../../migrations/catalog/0006_create_requester_tables.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const catalogMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createCatalogTables },
  { version: 2, sql: createLookupTables },
  { version: 3, sql: indexStartedAt },
  { version: 4, sql: createResearchTables },
  { version: 5, sql: createSearchPickups },
  { version: 6, sql: createRequesterTables },
];
