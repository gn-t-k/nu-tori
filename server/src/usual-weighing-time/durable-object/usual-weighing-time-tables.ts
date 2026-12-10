import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";

const usualWeighingTimes = sqliteTable("usual_weighing_times", {
  id: text("id").$type<RecordId>().primaryKey(),
});

const usualWeighingTimeChanges = sqliteTable("usual_weighing_time_changes", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  minuteOfDay: integer("minute_of_day").notNull(),
});

export const usualWeighingTimeTables = {
  usualWeighingTimes,
  usualWeighingTimeChanges,
};
