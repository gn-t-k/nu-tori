import { desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { LatestTimeZoneStore } from "../domain/latest-time-zone-store";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncRequestLogs, syncRequestTimeZones } = syncLedgerTables;

export const createLatestTimeZoneStore = (db: DrizzleSqliteDODatabase): LatestTimeZoneStore => ({
  find: () =>
    db
      .select({ timeZone: syncRequestTimeZones.timeZone })
      .from(syncRequestLogs)
      .innerJoin(
        syncRequestTimeZones,
        eq(syncRequestTimeZones.syncRequestLogId, syncRequestLogs.id),
      )
      .orderBy(desc(syncRequestLogs.receivedAt))
      .limit(1)
      .get()?.timeZone,
});
