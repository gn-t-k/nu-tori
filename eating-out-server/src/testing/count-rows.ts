import { env, runInDurableObject } from "cloudflare:test";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";

export const countRows = (): Promise<Record<string, number>> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage: { sql } }) => {
    const names = sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name <> 'durable_object_migrations'",
      )
      .toArray();
    return Object.fromEntries(
      names.map(({ name }) => [
        name,
        sql.exec<{ count: number }>(`SELECT count(*) AS count FROM ${name}`).one().count,
      ]),
    );
  });
