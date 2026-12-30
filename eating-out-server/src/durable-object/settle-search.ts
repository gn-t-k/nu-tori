import { eq } from "drizzle-orm";
import type { FailureReason } from "../domain/failure-reason";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { searches, searchFindings, searchMisses, searchPages } = catalogTables;

export const recordSearchMiss = (
  db: CatalogDatabase,
  searchId: number,
  reason: FailureReason,
  missedAt: Date,
): void => {
  db.insert(searchMisses).values({ searchId, reason, missedAt }).run();
  deleteWorkInProgress(db, searchId);
};

export const settleSearch = (
  db: CatalogDatabase,
  searchId: number,
  sourceUrl: string,
  foundAt: Date,
): void => {
  db.insert(searchFindings).values({ searchId, sourceUrl, foundAt }).run();
  deleteWorkInProgress(db, searchId);
};

export const deleteSearch = (db: CatalogDatabase, searchId: number): void => {
  db.delete(searches).where(eq(searches.id, searchId)).run();
};

const deleteWorkInProgress = (db: CatalogDatabase, searchId: number): void => {
  db.delete(searchPages).where(eq(searchPages.searchId, searchId)).run();
};
