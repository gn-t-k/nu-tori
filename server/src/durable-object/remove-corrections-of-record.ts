import { and, eq, inArray } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { CorrectionTable } from "./correction-table";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncWriteReceipts } = syncLedgerTables;

export const removeCorrectionsOfRecord = (
  db: DrizzleSqliteDODatabase,
  corrections: CorrectionTable,
  { recordType, recordId }: Pick<typeof syncWriteReceipts.$inferSelect, "recordType" | "recordId">,
): void => {
  db.delete(corrections)
    .where(
      inArray(
        corrections.syncWriteReceiptId,
        db
          .select({ id: syncWriteReceipts.id })
          .from(syncWriteReceipts)
          .where(
            and(
              eq(syncWriteReceipts.recordType, recordType),
              eq(syncWriteReceipts.recordId, recordId),
            ),
          ),
      ),
    )
    .run();
};
