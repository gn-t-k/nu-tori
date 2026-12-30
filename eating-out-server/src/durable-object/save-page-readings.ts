import type { RememberedRow } from "../domain/check-menu-rows";
import type { FailureReason } from "../domain/failure-reason";
import type { MenuRow } from "../domain/menu-row";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { ActiveSearch } from "./find-unfinished-search";

const { searchPageReadings, searchRejectedRows, searchRows } = catalogTables;

// failureReason の null は、確かめられた行があること
export type PageReading = {
  position: number;
  contentHash: string | null;
  failureReason: FailureReason | null;
  rows: MenuRow[];
  rejectedRows: RememberedRow[];
};

export const savePageReadings = (
  db: CatalogDatabase,
  { searchId }: ActiveSearch,
  readings: readonly PageReading[],
): void => {
  for (const { position, contentHash, failureReason, rows, rejectedRows } of readings) {
    const saved = db
      .insert(searchPageReadings)
      .values({ searchId, position, contentHash, failureReason })
      .onConflictDoNothing()
      .returning()
      .all();
    if (saved.length === 0) continue;
    for (const row of rows) {
      db.insert(searchRows)
        .values({
          searchId,
          pagePosition: position,
          section: row.section,
          name: row.name,
          size: row.size,
          energyKcal: row.kcal,
          proteinG: row.protein,
          fatG: row.fat,
          carbohydrateG: row.carbohydrate,
          saltG: row.salt,
        })
        .run();
    }
    for (const { name, size, reason } of rejectedRows) {
      db.insert(searchRejectedRows)
        .values({ searchId, pagePosition: position, name, size, reason })
        .run();
    }
  }
};
