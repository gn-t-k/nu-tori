import { desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { LatestAppVersionStore } from "../domain/latest-app-version-store";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncDeviceRequestLogs, syncRequestLogs } = syncLedgerTables;

export const createLatestAppVersionStore = (
  db: DrizzleSqliteDODatabase,
): LatestAppVersionStore => ({
  find: () =>
    db
      .select({ appVersion: syncDeviceRequestLogs.appVersion })
      .from(syncRequestLogs)
      .innerJoin(
        syncDeviceRequestLogs,
        eq(syncDeviceRequestLogs.syncRequestLogId, syncRequestLogs.id),
      )
      .orderBy(desc(syncRequestLogs.receivedAt))
      .limit(1)
      .get()?.appVersion,
});
