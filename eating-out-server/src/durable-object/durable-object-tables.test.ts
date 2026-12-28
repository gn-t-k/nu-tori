import { env, reset, runInDurableObject } from "cloudflare:test";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import { beforeEach, describe, expect, test } from "vitest";
import {
  type ActualColumn,
  findTableDeclarationMismatches,
} from "../testing/find-table-declaration-mismatches";
import { seedShop } from "../testing/seed-shop";
import { catalogTables } from "./catalog-tables";
import { getCatalogDurableObject } from "./get-catalog-durable-object";
import { getStopsDurableObject } from "./get-stops-durable-object";
import { stopsTables } from "./stops-tables";

describe("表の宣言と移行", () => {
  beforeEach(() => reset());

  test("値のデータベースの表と列が、宣言と合っていること", async () => {
    expect(
      await runInDurableObject(getCatalogDurableObject(env), (_, { storage }) =>
        findMismatches(storage.sql, Object.values(catalogTables)),
      ),
    ).toEqual([]);
  });

  test("停止のデータベースの表と列が、宣言と合っていること", async () => {
    expect(
      await runInDurableObject(getStopsDurableObject(env), (_, { storage }) =>
        findMismatches(storage.sql, Object.values(stopsTables)),
      ),
    ).toEqual([]);
  });

  describe("2つの店に表があるとき", () => {
    beforeEach(async () => {
      const menus = [{ readAt: "2026-10-01T00:00:00Z", items: [] }];
      await seedShop({ name: "テスト食堂", menus });
      await seedShop({ name: "見本亭", menus });
    });

    test("別の店の表を、確かめた表として書けないこと", async () => {
      const writing = runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
        storage.sql.exec(
          "UPDATE check_confirmations SET menu_id = (SELECT id FROM menus WHERE shop_id = 2) WHERE shop_id = 1",
        );
      });
      await expect(writing).rejects.toThrow("FOREIGN KEY constraint failed");
    });
  });
});

const findMismatches = (sql: SqlStorage, tables: SQLiteTable[]): string[] => {
  const declaredNames = tables.map((table) => getTableConfig(table).name);
  const undeclared = sql
    .exec<{ name: string }>(
      "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name <> 'durable_object_migrations'",
    )
    .toArray()
    .filter(({ name }) => !declaredNames.includes(name))
    .map(({ name }) => `${name}: 宣言に無い表`);
  return [
    ...undeclared,
    ...tables.flatMap((table) =>
      findTableDeclarationMismatches(
        table,
        sql
          .exec<ActualColumn>(
            `SELECT name, type, "notnull", pk FROM pragma_table_info(?)`,
            getTableConfig(table).name,
          )
          .toArray(),
      ),
    ),
  ];
};
