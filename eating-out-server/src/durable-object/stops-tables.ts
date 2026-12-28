import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { stopReasons } from "../domain/stop-target";

const stops = sqliteTable(
  "stops",
  {
    id: integer("id").primaryKey(),
    scope: text("scope", { enum: ["service", "domain", "shop"] }).notNull(),
    target: text("target").notNull(),
    reason: text("reason", { enum: stopReasons }).notNull(),
    stoppedAt: integer("stopped_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("stops_scope_target").on(table.scope, table.target)],
);

const stopEnds = sqliteTable("stop_ends", {
  stopId: integer("stop_id")
    .primaryKey()
    .references(() => stops.id),
  endedAt: integer("ended_at", { mode: "timestamp_ms" }).notNull(),
});

export const stopsTables = { stops, stopEnds };
