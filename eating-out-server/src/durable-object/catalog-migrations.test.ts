import { abortAllDurableObjects, env, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { catalogMigrations } from "./catalog-migrations";
import { getCatalogDurableObject } from "./get-catalog-durable-object";

describe("値のデータベースの移行", () => {
  describe("見分けの表が無い版に、店・呼び名・ドメイン・表があるとき", () => {
    let before: Record<string, Record<string, unknown>[]>;
    beforeEach(async () => {
      await reset();
      vi.useFakeTimers({ toFake: ["Date"], now: 1 });
      await runInDurableObject(getCatalogDurableObject(env), async (_, { storage }) => {
        await storage.deleteAll();
        applyDurableObjectMigrations(storage, catalogMigrations.slice(0, 1));
        storage.sql.exec(rowsOfFirstVersion);
      });
      before = await readRows();
      await abortAllDurableObjects();
      return () => vi.useRealTimers();
    });

    test("行を変えず、今ある呼び名を開発者が確かめたものとし、値を返すこと", async () => {
      expect(await exports.default.search({ shop: "みほん", item: "見本丼" })).toMatchObject({
        answer: "found",
        items: [{ name: "見本丼", sizes: [{ kcal: 700 }] }],
        source: { shop: "見本食堂" },
      });
      const [name] = before["shop_names"] ?? [];
      expect(await readRows()).toEqual({
        ...before,
        shop_names: [{ ...name, evidence: "developer" }],
      });
    });
  });

  describe("動き出した時刻を記録していない版に、調べものがあるとき", () => {
    beforeEach(async () => {
      await reset();
      await runInDurableObject(getCatalogDurableObject(env), async (_, { storage }) => {
        await storage.deleteAll();
        applyDurableObjectMigrations(storage, catalogMigrations.slice(0, 4));
        storage.sql.exec(
          "INSERT INTO shops VALUES (1, '見本食堂'); INSERT INTO searches VALUES (1, 1, 5), (2, 1, 9)",
        );
      });
      await abortAllDurableObjects();
    });

    test("始めた時に動き出したものとすること", async () => {
      expect(
        await runInDurableObject(getCatalogDurableObject(env), (_, { storage }) =>
          storage.sql.exec("SELECT * FROM search_pickups").toArray(),
        ),
      ).toEqual([
        { search_id: 1, picked_up_at: 5 },
        { search_id: 2, picked_up_at: 9 },
      ]);
    });
  });
});

const tablesOfFirstVersion = [
  "shops",
  "shop_domains",
  "shop_names",
  "menus",
  "menu_items",
  "menu_item_sizes",
  "checks",
  "check_confirmations",
];

const rowsOfFirstVersion = `
  INSERT INTO shops VALUES (1, '見本食堂');
  INSERT INTO shop_domains VALUES (1, 'sample.example', 'developer', 1);
  INSERT INTO shop_names VALUES ('みほん', 1, 1);
  INSERT INTO menus VALUES (1, 1, 'hash', 1);
  INSERT INTO menu_items VALUES (1, 1, 0, NULL, '見本丼');
  INSERT INTO menu_item_sizes VALUES (1, 1, 0, NULL, 700, NULL, NULL, NULL, NULL);
  INSERT INTO checks VALUES (1, 1, 'https://sample.example/menu', 1);
  INSERT INTO check_confirmations VALUES (1, 1, 1, 1);
`;

const readRows = (): Promise<Record<string, Record<string, unknown>[]>> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) =>
    Object.fromEntries(
      tablesOfFirstVersion.map((table) => [
        table,
        storage.sql.exec(`SELECT * FROM ${table}`).toArray(),
      ]),
    ),
  );
