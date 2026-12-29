import { type AnyColumn, type SQL, sql } from "drizzle-orm";

// Durable Object の SQLite は、1つのクエリに渡せる変数が 100 まで。ID がいくつでも変数1つで渡す
export const isOneOfIds = (column: AnyColumn, ids: readonly string[]): SQL =>
  sql`${column} in (select value from json_each(${JSON.stringify(ids)}))`;
