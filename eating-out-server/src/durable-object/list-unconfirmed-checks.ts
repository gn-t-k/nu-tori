import { and, desc, eq, gt } from "drizzle-orm";
import type { UnconfirmedCheck } from "../domain/summarize-unconfirmed-checks";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";
import type { CurrentMenu } from "./find-current-menu";

const { checkFailures, checks } = catalogTables;

export const listUnconfirmedChecks = (
  db: CatalogDatabase,
  shopId: number,
  { checkId }: CurrentMenu,
): UnconfirmedCheck[] =>
  db
    .select({ startedAt: checks.startedAt, failure: checkFailures })
    .from(checks)
    .leftJoin(checkFailures, eq(checkFailures.checkId, checks.id))
    .where(and(eq(checks.shopId, shopId), gt(checks.id, checkId)))
    .orderBy(desc(checks.id))
    .all()
    .map(({ startedAt, failure }) => ({
      reason: failure?.reason ?? "interrupted",
      failedAt: failure?.failedAt ?? startedAt,
    }));
