import { env, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { catalogTables } from "./durable-object/catalog-tables";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { getStopsDurableObject } from "./durable-object/get-stops-durable-object";
import { countRows } from "./testing/count-rows";
import { type SeedMenu, seedShop } from "./testing/seed-shop";

describe("開発者の操作", () => {
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-08T00:00:00Z") });
    await seedShop({ name: "テスト食堂", domains: ["group.example"], menus: [sampleMenu()] });
    await seedShop({ name: "見本亭", domains: ["group.example"], menus: [sampleMenu()] });
    await seedShop({
      name: "別会社の食堂",
      domains: ["other.example"],
      menus: [sampleMenu("https://files.cdn.example/menu.pdf")],
    });
    return () => vi.useRealTimers();
  });

  describe("店を止めたとき", () => {
    test("字の書き方が違っても当たり、変えたことと当たった店を返すこと", async () => {
      expect(await stop({ scope: "shop", shop: "ﾃｽﾄ 食堂" })).toEqual({
        changed: true,
        affectedShops: ["テスト食堂"],
      });
    });

    test("その店は stopped を返し、同じドメインの別の店は値を返すこと", async () => {
      await stop({ scope: "shop", shop: "テスト食堂" });
      expect(await search("テスト食堂")).toEqual({
        answer: "not_found",
        reason: "stopped",
        shop: "テスト食堂",
        retryAfterSeconds: null,
      });
      expect(await search("見本亭")).toMatchObject({ answer: "found" });
    });

    test("もう一度止めても何も変えず、1回の再開で戻ること", async () => {
      await stop({ scope: "shop", shop: "テスト食堂" });
      expect(await stop({ scope: "shop", shop: "テスト食堂" })).toMatchObject({ changed: false });
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "テスト食堂" });
      expect(await search("テスト食堂")).toMatchObject({ answer: "found" });
    });
  });

  describe("呼び名で止めたとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "正式な見本食堂",
        domains: ["group.example"],
        calledNames: ["みほん"],
        menus: [sampleMenu()],
      });
    });

    test("どの名前で聞いても stopped を返し、同じドメインの別の店は値を返すこと", async () => {
      expect(await stop({ scope: "shop", shop: "みほん" })).toEqual({
        changed: true,
        affectedShops: ["正式な見本食堂"],
      });
      expect(await search("正式な見本食堂")).toMatchObject({ reason: "stopped" });
      expect(await search("みほん")).toMatchObject({ reason: "stopped" });
      expect(await search("見本亭")).toMatchObject({ answer: "found" });
    });

    test("呼び名で消しても、当たると見せた店の値だけが無くなること", async () => {
      const before = await countRows();
      expect(await exports.DeveloperOperations.erase("みほん")).toEqual({
        changed: true,
        affectedShops: ["正式な見本食堂"],
      });
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "みほん" });
      expect(await search("正式な見本食堂")).toMatchObject({ reason: "not_published" });
      expect(await countRows()).toMatchObject({ menus: (before["menus"] ?? 0) - 1 });
    });
  });

  describe("まだ登録の無い店を止めたとき", () => {
    beforeEach(async () => {
      await stop({ scope: "shop", shop: "これからの食堂" });
    });

    test("当たった店が無いと返すこと", async () => {
      expect(
        await exports.DeveloperOperations.previewStop({ scope: "shop", shop: "これからの食堂" }),
      ).toEqual({ affectedShops: [] });
    });

    test("あとで登録されても stopped を返すこと", async () => {
      await seedShop({ name: "これからの食堂", menus: [sampleMenu()] });
      expect(await search("これからの食堂")).toMatchObject({ reason: "stopped" });
    });
  });

  describe("ドメインで止めたとき", () => {
    test("同じドメインの店をすべて止め、別の会社の店は止めないこと", async () => {
      expect(await stop({ scope: "domain", domain: "group.example" })).toEqual({
        changed: true,
        affectedShops: ["テスト食堂", "見本亭"],
      });
      expect(await search("見本亭")).toMatchObject({ reason: "stopped" });
      expect(await search("別会社の食堂")).toMatchObject({ answer: "found" });
    });

    test("表を取ったサイトがそのサブドメインなら止めること", async () => {
      await stop({ scope: "domain", domain: "cdn.example" });
      expect(await search("別会社の食堂")).toMatchObject({ reason: "stopped" });
    });

    test("名前の終わりが同じだけの別のドメインには当たらないこと", async () => {
      expect(await stop({ scope: "domain", domain: "roup.example" })).toMatchObject({
        affectedShops: [],
      });
    });
  });

  describe("最後の確かめが、値を取ったのと別のサイトで失敗しているとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "引っ越した食堂",
        menus: [sampleMenu("https://old.example/menu")],
        failures: [{ reason: "source_error", failedAt: "2026-10-05T00:00:00Z" }],
      });
    });

    test("返している値を取ったサイトを止めても、最後に確かめたサイトを止めても当たること", async () => {
      const previews = [
        await exports.DeveloperOperations.previewStop({ scope: "domain", domain: "old.example" }),
        await exports.DeveloperOperations.previewStop({ scope: "domain", domain: "test.example" }),
      ];
      expect(previews).toEqual([
        { affectedShops: ["引っ越した食堂"] },
        { affectedShops: ["引っ越した食堂"] },
      ]);
    });
  });

  describe("全体を止めたとき", () => {
    beforeEach(async () => {
      await stop({ scope: "service" });
    });

    test("登録済みの店にも知らない店にも stopped を返すこと", async () => {
      expect(await search("テスト食堂")).toMatchObject({ reason: "stopped" });
      expect(await search("知らない食堂")).toMatchObject({ reason: "stopped" });
    });

    test("再開すると値を返すこと", async () => {
      await exports.DeveloperOperations.resume({ scope: "service" });
      expect(await search("テスト食堂")).toMatchObject({ answer: "found" });
    });
  });

  describe("店とドメインの両方で止めたとき", () => {
    beforeEach(async () => {
      await stop({ scope: "shop", shop: "テスト食堂" });
      await stop({ scope: "domain", domain: "group.example" });
    });

    test("片方だけ再開しても止まったままで、両方を再開すると値を返すこと", async () => {
      expect(
        await exports.DeveloperOperations.resume({ scope: "domain", domain: "group.example" }),
      ).toEqual({ changed: true, affectedShops: ["テスト食堂", "見本亭"] });
      expect(await search("テスト食堂")).toMatchObject({ reason: "stopped" });
      expect(await search("見本亭")).toMatchObject({ answer: "found" });
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "テスト食堂" });
      expect(await search("テスト食堂")).toMatchObject({ answer: "found" });
    });
  });

  describe("止めていないものを再開したとき", () => {
    test("何も変えないこと", async () => {
      expect(
        await exports.DeveloperOperations.resume({ scope: "shop", shop: "テスト食堂" }),
      ).toEqual({ changed: false, affectedShops: ["テスト食堂"] });
    });
  });

  describe("巻き添えを見たとき", () => {
    test("当たる店を返し、止めないこと", async () => {
      expect(
        await exports.DeveloperOperations.previewStop({ scope: "domain", domain: "group.example" }),
      ).toEqual({ affectedShops: ["テスト食堂", "見本亭"] });
      expect(await search("テスト食堂")).toMatchObject({ answer: "found" });
    });
  });

  describe("店の値を消したとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "消す食堂",
        domains: ["erased.example"],
        calledNames: ["けす"],
        menus: [
          {
            ...sampleMenu(),
            items: [
              {
                name: "見本丼",
                sizes: [
                  {
                    size: null,
                    kcal: 700,
                    nutrients: [{ nutrient: "食物繊維", amount: 1, unit: "g" }],
                  },
                ],
              },
            ],
            rejectedSizes: [{ name: "見本うどん", size: null }],
            isRetracted: true,
          },
          sampleMenu(),
        ],
        failures: [{ reason: "source_error", failedAt: "2026-09-01T00:00:00Z" }],
        misses: [{ reason: "not_published", missedAt: "2026-08-01T00:00:00Z" }],
      });
    });

    test("その店の値と確かめた記録だけが無くなり、店と呼び名とドメインは残ること", async () => {
      const before = await countRows();
      await seedShop({ name: "あとの食堂" });
      expect(await exports.DeveloperOperations.erase("消す食堂")).toEqual({
        changed: true,
        affectedShops: ["消す食堂"],
      });
      const { shops, shop_domains, shop_names, ...values } = await countRows();
      expect({ shops, shop_domains, shop_names }).toEqual({
        shops: 5,
        shop_domains: before["shop_domains"],
        shop_names: before["shop_names"],
      });
      expect(values).toEqual({
        searches: 0,
        search_pickups: 0,
        search_findings: 0,
        search_misses: 0,
        search_pages: 0,
        search_page_readings: 0,
        search_rows: 0,
        search_rejected_rows: 0,
        search_ai_calls: 0,
        menus: 3,
        menu_pages: 0,
        menu_items: 3,
        menu_item_sizes: 3,
        menu_item_size_nutrients: 0,
        menu_rejected_sizes: 0,
        menu_retractions: 0,
        checks: 3,
        check_confirmations: 3,
        check_failures: 0,
        check_rejected_contents: 0,
        lookups: 0,
        lookup_shops: 0,
        lookup_misses: 0,
        lookup_requesters: 0,
        requester_starts: 0,
        ai_calls: 0,
        ai_call_usages: 0,
        ai_call_estimates: 0,
      });
    });

    test("呼び名で聞いても stopped を返すこと", async () => {
      await exports.DeveloperOperations.erase("消す食堂");
      expect(await search("けす")).toMatchObject({ reason: "stopped", shop: "消す食堂" });
    });

    test("もう一度消しても、何も変えずに終わること", async () => {
      await exports.DeveloperOperations.erase("消す食堂");
      expect(await exports.DeveloperOperations.erase("消す食堂")).toEqual({
        changed: false,
        affectedShops: ["消す食堂"],
      });
    });

    test("止めたところで落ちていても、もう一度消せば値が無くなること", async () => {
      await stop({ scope: "shop", shop: "消す食堂" });
      expect(await exports.DeveloperOperations.erase("消す食堂")).toMatchObject({ changed: true });
      expect(await countRows()).toMatchObject({ menus: 3, checks: 3, searches: 0 });
    });

    test("停止を書けなければ、値を消さないこと", async () => {
      const before = await countRows();
      await runInDurableObject(getStopsDurableObject(env), (_, state) => {
        state.storage.sql.exec("ALTER TABLE stops RENAME TO broken_stops");
      });
      const outcome = await exports.DeveloperOperations.erase("消す食堂").then(
        () => "消した",
        () => "失敗した",
      );
      expect(outcome).toBe("失敗した");
      expect(await countRows()).toEqual(before);
    });

    test("再開しても値が無いこと", async () => {
      await exports.DeveloperOperations.erase("消す食堂");
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "消す食堂" });
      expect(await search("消す食堂")).toMatchObject({
        answer: "not_found",
        reason: "not_published",
      });
    });
  });

  describe("AI を使ったあとに状態を見たとき", () => {
    beforeEach(async () => {
      const [lastMonth, yesterday, today] = [
        "2026-09-30T14:59:59Z",
        "2026-10-07T14:59:59Z",
        "2026-10-07T15:00:00Z",
      ];
      await seedAiCalls([
        { purpose: "find_first_menu", model: haiku, calledAt: lastMonth, usage: millionOutputs },
        { purpose: "find_first_menu", model: haiku, calledAt: yesterday, usage: millionOutputs },
        { purpose: "read_first_menu", model: haiku, calledAt: today, estimate: millionOutputs },
        { purpose: "read_menu_again", model: sonnet, calledAt: today, usage: millionOutputs },
        { purpose: "identify_shop", model: haiku, calledAt: yesterday, usage: millionOutputs },
        { purpose: "identify_shop", model: sonnet, calledAt: today },
      ]);
      const misses = [yesterday, today].map((missedAt) => ({
        reason: "not_published" as const,
        missedAt,
      }));
      await seedShop({ name: "見本庵", misses });
    });

    test("今月の費用を使い道ごとに、使ったモデルの単価で、今日始めた数と一緒に、上限を添えて返すこと", async () => {
      expect((await exports.DeveloperOperations.status()).aiSpending).toEqual({
        research: {
          first: { dollars: 1, dollarsPerMonth: 3.1 },
          again: { dollars: 10, dollarsPerMonth: 6.2 },
        },
        searches: { today: 1, perDay: 10 },
        identification: { dollars: 0.5, callsToday: 1, callsPerDay: 100 },
      });
    });
  });

  describe("値のデータベースが壊れているとき", () => {
    beforeEach(async () => {
      vi.spyOn(console, "error").mockReturnValue();
      await runInDurableObject(getCatalogDurableObject(env), (_, state) => {
        state.storage.sql.exec("ALTER TABLE shops RENAME TO broken_shops");
      });
    });

    test("当たる店は分からないと返しつつ、止められること", async () => {
      expect(await stop({ scope: "shop", shop: "テスト食堂" })).toEqual({
        changed: true,
        affectedShops: null,
      });
      await runInDurableObject(getCatalogDurableObject(env), (_, state) => {
        state.storage.sql.exec("ALTER TABLE broken_shops RENAME TO shops");
      });
      expect(await search("テスト食堂")).toMatchObject({ reason: "stopped" });
    });
  });
});

const stop = async (
  target: Parameters<typeof exports.DeveloperOperations.stop>[0],
): Promise<{ changed: boolean; affectedShops: string[] | null }> =>
  exports.DeveloperOperations.stop(target, "requested");

const search = async (shop: string) => exports.default.search({ shop, item: "見本丼" });

const sampleMenu = (url = "https://www.group.example/menu"): SeedMenu => ({
  readAt: "2026-10-04T03:00:00Z",
  url,
  items: [{ name: "見本丼", sizes: [{ size: null, kcal: 700 }] }],
});

const [haiku, sonnet] = ["claude-haiku-5-5", "claude-sonnet-5-6"] as const;
const millionOutputs = { inputTokens: 0, outputTokens: 1_000_000, webSearchCount: 0 };

type SeedAiCall = {
  purpose: (typeof catalogTables.aiCalls.$inferInsert)["purpose"];
  model: string;
  calledAt: string;
  usage?: typeof millionOutputs;
  estimate?: typeof millionOutputs;
};

const seedAiCalls = (calls: SeedAiCall[]): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
    const db = drizzle(storage);
    for (const { purpose, model, calledAt, usage, estimate } of calls) {
      const { id: aiCallId } = db
        .insert(catalogTables.aiCalls)
        .values({ purpose, model, calledAt: new Date(calledAt) })
        .returning()
        .get();
      if (usage)
        db.insert(catalogTables.aiCallUsages)
          .values({ aiCallId, ...usage })
          .run();
      if (estimate)
        db.insert(catalogTables.aiCallEstimates)
          .values({ aiCallId, ...estimate })
          .run();
    }
  });
