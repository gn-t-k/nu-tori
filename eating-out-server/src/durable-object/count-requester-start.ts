import { sql } from "drizzle-orm";
import type { RequesterStart } from "../domain/requester-limits";
import { toDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { requesterStarts } = catalogTables;

// 返り値は、始められなかったときに数えなかったことにする関数
export const countRequesterStart = (
  db: CatalogDatabase,
  { requester, kind }: RequesterStart,
  now: Date,
): (() => void) => {
  if (requester === undefined) return () => {};
  const add = (difference: 1 | -1): void => {
    db.insert(requesterStarts)
      .values({ startedOn: toDayInJapan(now), requester, kind, startCount: difference })
      .onConflictDoUpdate({
        target: [requesterStarts.startedOn, requesterStarts.requester, requesterStarts.kind],
        set: { startCount: sql`${requesterStarts.startCount} + ${difference}` },
      })
      .run();
  };
  add(1);
  return () => add(-1);
};
