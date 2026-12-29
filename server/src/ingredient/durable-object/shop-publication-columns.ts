import { integer, text } from "drizzle-orm/sqlite-core";

export const shopPublicationColumns = {
  shop: text("shop").notNull(),
  item: text("item").notNull(),
  section: text("section"),
  size: text("size"),
  url: text("url").notNull(),
  checkedAt: integer("checked_at", { mode: "timestamp_ms" }).notNull(),
  valuesChangedAt: integer("values_changed_at", { mode: "timestamp_ms" }).notNull(),
};
