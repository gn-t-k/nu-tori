import { and, eq } from "drizzle-orm";
import { composeDailyLimitAnswer } from "../domain/compose-daily-limit-answer";
import { requesterLimits, type RequesterStart } from "../domain/requester-limits";
import type { FailedAnswer } from "../domain/search-answer";
import { toDayInJapan } from "../domain/to-day-in-japan";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { requesterStarts } = catalogTables;

export const findRequesterLimit = (
  db: CatalogDatabase,
  { requester, kind }: RequesterStart,
  now: Date,
): FailedAnswer | undefined => {
  if (requester === undefined) return undefined;
  const today = db
    .select()
    .from(requesterStarts)
    .where(
      and(
        eq(requesterStarts.startedOn, toDayInJapan(now)),
        eq(requesterStarts.requester, requester),
        eq(requesterStarts.kind, kind),
      ),
    )
    .get();
  return composeDailyLimitAnswer(
    { spent: today?.startCount ?? 0, limit: requesterLimits[kind] },
    now,
  );
};
