import { and, asc, eq, getTableColumns } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../domain/record-id";
import type { CorrectionTable } from "./correction-table";
import { isOneOfIds } from "./is-one-of-ids";
import { syncLedgerTables } from "./sync-ledger-tables";

const { syncWriteReceipts, syncWriteRecordChanges } = syncLedgerTables;

// 値の列は修正の表の列の名前で受け、別の表の列を渡せないようにする。戻り値の型は、表と列の名前の型引数から Drizzle が決めるので書かない
export const findLatestCorrections = <
  TCorrections extends CorrectionTable,
  TValueColumn extends keyof TCorrections["_"]["columns"],
>(
  db: DrizzleSqliteDODatabase,
  corrections: TCorrections,
  valueColumn: TValueColumn,
  {
    recordType,
    recordIds,
  }: Pick<typeof syncWriteReceipts.$inferSelect, "recordType"> & {
    recordIds: readonly RecordId[];
  },
) =>
  new Map(
    db
      .select({
        recordId: syncWriteReceipts.recordId,
        value: getTableColumns(corrections)[valueColumn],
        sequence: syncWriteRecordChanges.recordChangeSequence,
      })
      .from(corrections)
      .innerJoin(syncWriteReceipts, eq(syncWriteReceipts.id, corrections.syncWriteReceiptId))
      .innerJoin(
        syncWriteRecordChanges,
        eq(syncWriteRecordChanges.syncWriteReceiptId, corrections.syncWriteReceiptId),
      )
      .where(
        and(
          eq(syncWriteReceipts.recordType, recordType),
          isOneOfIds(syncWriteReceipts.recordId, recordIds),
        ),
      )
      .orderBy(asc(syncWriteRecordChanges.recordChangeSequence))
      .all()
      .map((correction) => [correction.recordId, correction]),
  );
