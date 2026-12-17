import type { AnySQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";

export type CorrectionTable = SQLiteTable & { syncWriteReceiptId: AnySQLiteColumn };
