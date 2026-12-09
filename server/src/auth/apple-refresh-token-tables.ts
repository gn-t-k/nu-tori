import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

const appleRefreshTokens = sqliteTable("apple_refresh_tokens", {
  accountId: text("account_id").primaryKey(),
  keyVersion: integer("key_version").notNull(),
  ciphertext: text("ciphertext").notNull(),
});

export const appleRefreshTokenTables = { appleRefreshTokens };
