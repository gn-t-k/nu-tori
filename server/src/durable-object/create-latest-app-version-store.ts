import { desc } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { LatestAppVersionStore } from "../domain/latest-app-version-store";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncRequestLogs } = syncLedgerTables;

export const createLatestAppVersionStore = (
  db: DrizzleSqliteDODatabase,
): LatestAppVersionStore => ({
  find: () =>
    db
      .select({ appVersion: syncRequestLogs.appVersion })
      .from(syncRequestLogs)
      .orderBy(desc(syncRequestLogs.receivedAt))
      .limit(1)
      .get()?.appVersion,
});
