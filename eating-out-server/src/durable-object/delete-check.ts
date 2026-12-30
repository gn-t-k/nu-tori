import { eq } from "drizzle-orm";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { checks } = catalogTables;

export const deleteCheck = (db: CatalogDatabase, checkId: number): void => {
  db.delete(checks).where(eq(checks.id, checkId)).run();
};
