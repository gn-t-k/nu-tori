import { createHash } from "node:crypto";
import { asc, eq } from "drizzle-orm";
import type { FailureReason } from "../domain/failure-reason";
import { keepsEnoughItems } from "../domain/keeps-enough-items";
import { mergeReadRows } from "../domain/merge-read-rows";
import type { Domain } from "../domain/parse-domain";
import { type OfficialUrl, parseOfficialUrl } from "../domain/parse-official-url";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import { confirmCheckedMenu } from "./confirm-checked-menu";
import { findCurrentMenu } from "./find-current-menu";
import type { ActiveSearch } from "./find-unfinished-search";
import { isFromRetractedPages } from "./is-from-retracted-pages";
import { readMenu } from "./read-menu";
import type { PageReading } from "./save-page-readings";
import { recordSearchMiss, settleSearch } from "./settle-search";

const { checks, searchPageReadings, searchPages, searchRejectedRows, searchRows } = catalogTables;

export const finishSearch = (
  db: CatalogDatabase,
  { searchId, startedAt, shop, domains }: ActiveSearch,
  now: Date,
): void => {
  const pages = listReadPages(db, searchId);
  const { items, rejectedRows } = mergeReadRows(pages);
  const sourceUrl = findSourceUrl(pages, domains);
  if (items.length === 0 || sourceUrl === undefined) {
    recordSearchMiss(db, searchId, findMissReason(pages), now);
    return;
  }
  const menuPages = pages.map(({ url, contentHash }) => ({ url, contentHash }));
  const menu = {
    contentHash: createHash("sha256").update(JSON.stringify(menuPages)).digest("hex"),
    items,
    rememberedRows: rejectedRows,
    pages: menuPages,
  };
  const current = findCurrentMenu(db, shop.id);
  const isReplaceable =
    current === undefined ||
    keepsEnoughItems({ current: readMenu(db, current.menuId).items, next: items });
  const valueHashes = pages.filter(({ rows }) => rows.length > 0).map((page) => page.contentHash);
  if (!isReplaceable || isFromRetractedPages(db, shop.id, valueHashes)) {
    recordSearchMiss(db, searchId, "value_rejected", now);
    return;
  }
  const { id: checkId } = db
    .insert(checks)
    .values({ shopId: shop.id, sourceUrl, startedAt })
    .returning()
    .get();
  confirmCheckedMenu(db, { checkId, shopId: shop.id, menu }, now);
  settleSearch(db, searchId, sourceUrl, now);
};

type SavedPage = PageReading & { url: string };

const listReadPages = (db: CatalogDatabase, searchId: number): SavedPage[] => {
  const rows = Map.groupBy(
    db
      .select()
      .from(searchRows)
      .where(eq(searchRows.searchId, searchId))
      .orderBy(asc(searchRows.id))
      .all(),
    ({ pagePosition }) => pagePosition,
  );
  const rejectedRows = Map.groupBy(
    db
      .select()
      .from(searchRejectedRows)
      .where(eq(searchRejectedRows.searchId, searchId))
      .orderBy(asc(searchRejectedRows.id))
      .all(),
    ({ pagePosition }) => pagePosition,
  );
  const readings = new Map(
    db
      .select()
      .from(searchPageReadings)
      .where(eq(searchPageReadings.searchId, searchId))
      .all()
      .map((reading) => [reading.position, reading]),
  );
  return db
    .select()
    .from(searchPages)
    .where(eq(searchPages.searchId, searchId))
    .orderBy(asc(searchPages.position))
    .all()
    .map(({ position, url }) => {
      const reading = readings.get(position);
      if (reading === undefined) throw new Error("読み終えていないページがある");
      return {
        position,
        url,
        contentHash: reading.contentHash,
        failureReason: reading.failureReason,
        rows: (rows.get(position) ?? []).map((row) => ({
          section: row.section,
          name: row.name,
          size: row.size,
          kcal: row.energyKcal,
          protein: row.proteinG,
          fat: row.fatG,
          carbohydrate: row.carbohydrateG,
          salt: row.saltG,
          others: [],
        })),
        rejectedRows: (rejectedRows.get(position) ?? []).map(({ name, size, reason }) => ({
          name,
          size,
          reason,
        })),
      };
    });
};

// 返事の出どころに書くのは、値の載る1つのページか、品ごとのページをたどれる一覧
const findSourceUrl = (
  pages: readonly SavedPage[],
  domains: readonly Domain[],
): OfficialUrl | undefined => {
  const withValues = pages.filter(({ rows }) => rows.length > 0);
  const lists = pages.filter(({ rows, failureReason }) => rows.length === 0 && !failureReason);
  return (withValues.length === 1 ? [...withValues, ...lists] : [...lists, ...withValues])
    .map(({ url }) => parseOfficialUrl(url, { domains }))
    .find((url) => url !== undefined);
};

const findMissReason = (pages: readonly SavedPage[]): FailureReason =>
  reasonsOfMiss.find((reason) => pages.some(({ failureReason }) => failureReason === reason)) ??
  "unreadable";

const reasonsOfMiss = ["value_rejected", "source_error"] as const;
