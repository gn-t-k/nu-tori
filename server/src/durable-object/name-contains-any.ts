import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

export const nameContainsAny = (name: SQLWrapper, words: readonly string[]): SQL =>
  sql`exists (select 1 from json_each(${JSON.stringify(words)}) where instr(lower(${name}), lower(value)) > 0)`;
