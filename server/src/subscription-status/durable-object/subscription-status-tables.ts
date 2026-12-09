import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// 書き足すだけ（#881）
const ledgeredSubscriptionStatuses = sqliteTable("ledgered_subscription_statuses", {
  sequence: integer("sequence").primaryKey({ autoIncrement: true }),
  status: text("status").notNull(),
  ledgeredAt: integer("ledgered_at", { mode: "timestamp_ms" }).notNull(),
});

export const subscriptionStatusTables = { ledgeredSubscriptionStatuses };
