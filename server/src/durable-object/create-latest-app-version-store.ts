import { desc, eq, isNull } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { LatestAppVersionStore } from "../domain/latest-app-version-store";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncPluginRequestLogs, syncRequestLogs } = syncLedgerTables;

export const createLatestAppVersionStore = (
  db: DrizzleSqliteDODatabase,
): LatestAppVersionStore => ({
  find: () =>
    db
      .select({ appVersion: syncRequestLogs.appVersion })
      .from(syncRequestLogs)
      .leftJoin(
        syncPluginRequestLogs,
        eq(syncPluginRequestLogs.syncRequestLogId, syncRequestLogs.id),
      )
      .where(isNull(syncPluginRequestLogs.syncRequestLogId))
      .orderBy(desc(syncRequestLogs.receivedAt))
      .limit(1)
      .get()?.appVersion,
});
