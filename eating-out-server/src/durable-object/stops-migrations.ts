import createStopTables from "../../migrations/stops/0001_create_stop_tables.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const stopsMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createStopTables },
];
