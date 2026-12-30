import { match } from "ts-pattern";
import type { SiteFinding } from "../domain/create-site-explorer";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { ActiveSearch } from "./find-unfinished-search";
import { recordSearchMiss } from "./settle-search";
import { pagesPerBatch } from "./list-unread-pages";

const { searchPageReadings, searchPages } = catalogTables;

// 返すのは、読むページの束の数。0 は、読むページが無いこと
export const saveSearchFinding = (
  db: CatalogDatabase,
  { searchId }: ActiveSearch,
  finding: SiteFinding,
  now: Date,
): number =>
  match(finding)
    .with({ result: "not_published" }, () => {
      recordSearchMiss(db, searchId, "not_published", now);
      return 0;
    })
    .with({ result: "refused" }, () => {
      recordSearchMiss(db, searchId, "unreadable", now);
      return 0;
    })
    .with({ result: "chosen" }, ({ pageUrls, listPages }) => {
      for (const [position, url] of pageUrls.entries()) {
        db.insert(searchPages).values({ searchId, position, url }).run();
      }
      for (const [index, { url, contentHash }] of listPages.entries()) {
        const position = pageUrls.length + index;
        db.insert(searchPages).values({ searchId, position, url }).run();
        db.insert(searchPageReadings).values({ searchId, position, contentHash }).run();
      }
      return Math.ceil(pageUrls.length / pagesPerBatch);
    })
    .exhaustive();
