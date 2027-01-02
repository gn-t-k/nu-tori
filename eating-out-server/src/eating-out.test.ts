import { env, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MenuAnswer, SearchAnswer } from "./domain/search-answer";
import { CatalogDurableObject } from "./durable-object/catalog-durable-object";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { getStopsDurableObject } from "./durable-object/get-stops-durable-object";
import worker from "./index";
import { type SeedMenu, seedShop } from "./testing/seed-shop";

const day = 86_400;

describe("外食サーバーの検索", () => {
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-08T00:00:00Z") });
    return () => vi.useRealTimers();
  });

  describe("登録済みの店に、今の表があるとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "テスト食堂",
        calledNames: ["テスしょく"],
        menus: [
          {
            readAt: "2026-10-04T03:00:00Z",
            url: "https://www.test.example/menu",
            items: [
              {
                name: "見本丼",
                sizes: [
                  {
                    size: "並盛",
                    kcal: 700,
                    others: [22.5, 24, 99.8, 2.5],
                    nutrients: [{ nutrient: "食物繊維", amount: 8.2, unit: "g" }],
                  },
                  { size: "大盛", kcal: 900, others: [28, 30, 130, 3.2] },
                ],
              },
              { name: "見本カレー", section: "期間限定", sizes: [{ size: null, kcal: 800 }] },
            ],
            rejectedSizes: [
              { name: "見本うどん", size: null },
              { name: "見本丼", size: "特盛" },
            ],
          },
        ],
      });
    });

    test("品名と大きさが言葉どおりなら、その1件を exact で返すこと", async () => {
      expect(await search("テスト食堂", "見本丼 並盛")).toEqual({
        answer: "found",
        match: "exact",
        items: [
          {
            name: "見本丼",
            section: null,
            sizes: [
              {
                size: "並盛",
                kcal: 700,
                protein: 22.5,
                fat: 24,
                carbohydrate: 99.8,
                salt: 2.5,
                others: [{ nutrient: "食物繊維", amount: 8.2, unit: "g" }],
                firstRegisteredAt: "2026-10-04T03:00:00.000Z",
                valuesChangedAt: "2026-10-04T03:00:00.000Z",
              },
            ],
          },
        ],
        omittedItems: 0,
        source: {
          shop: "テスト食堂",
          url: "https://www.test.example/menu",
          checkedAt: "2026-10-04T03:00:00.000Z",
          expiresAt: "2026-10-11T03:00:00.000Z",
        },
        stale: false,
        working: false,
      });
    });

    test("大きさを言わなければ、大きさを全部 name で返すこと", async () => {
      expect(await search("テスト食堂", "見本丼")).toMatchObject({
        answer: "found",
        match: "name",
        items: [{ name: "見本丼", sizes: [{ size: "並盛" }, { size: "大盛" }] }],
      });
    });

    test("kcal だけの品は、ほかの栄養を null で返すこと", async () => {
      expect(await search("テスト食堂", "見本カレー")).toMatchObject({
        match: "exact",
        items: [
          {
            section: "期間限定",
            sizes: [{ kcal: 800, protein: null, fat: null, carbohydrate: null, salt: null }],
          },
        ],
      });
    });

    test("覚えた呼び名でも、字の書き方が違っても、正式な名前の店を返すこと", async () => {
      const answers = [
        await search("ﾃｽしょく", "見本カレー"),
        await search("テスト 食堂", "見本カレー"),
      ];
      expect(answers).toMatchObject([
        { source: { shop: "テスト食堂" } },
        { source: { shop: "テスト食堂" } },
      ]);
    });

    test("落とした行に当たったら、別の大きさを返さず value_rejected を返すこと", async () => {
      const answers = [
        await search("テスト食堂", "見本丼 特盛"),
        await search("テスト食堂", "見本うどん"),
      ];
      expect(answers).toEqual([rejected, rejected]);
    });

    test("表に無い品には、値を落とした品も含む店の品の名前を添えて、not_on_menu を返すこと", async () => {
      expect(await search("テスト食堂", "見本ラーメン")).toEqual({
        answer: "not_found",
        reason: "not_on_menu",
        shop: "テスト食堂",
        retryAfterSeconds: null,
        itemNames: ["見本丼", "見本カレー", "見本うどん"],
      });
    });

    test("長すぎる品の言葉には not_on_menu を返すこと", async () => {
      expect(await search("テスト食堂", "見本丼".repeat(40))).toMatchObject({
        reason: "not_on_menu",
      });
    });

    test("知らない店には、30日後に聞き直す unknown_shop を返すこと", async () => {
      expect(await search("知らない食堂", "見本丼")).toEqual({
        answer: "not_found",
        reason: "unknown_shop",
        retryAfterSeconds: 30 * day,
      });
    });

    test("店の名前の形がおかしければ、invalid_shop を返すこと", async () => {
      expect(await search("テスト食堂\nhttps://test.example", "見本丼")).toEqual({
        answer: "failed",
        reason: "invalid_shop",
        retryAfterSeconds: null,
      });
    });

    test("使う側の口からは、検索と品の一覧だけを呼べること", () => {
      expect(Object.getOwnPropertyNames(worker.prototype)).toEqual([
        "constructor",
        "search",
        "listMenu",
      ]);
    });

    test("品の一覧は、品名・欄・大きさごとの値と、店・URL・確かめた日を付けて返すこと", async () => {
      expect(await exports.default.listMenu({ shop: "テスしょく" })).toEqual({
        answer: "found",
        items: [
          {
            name: "見本丼",
            section: null,
            sizes: [
              {
                size: "並盛",
                kcal: 700,
                protein: 22.5,
                fat: 24,
                carbohydrate: 99.8,
                salt: 2.5,
                others: [{ nutrient: "食物繊維", amount: 8.2, unit: "g" }],
                firstRegisteredAt: "2026-10-04T03:00:00.000Z",
                valuesChangedAt: "2026-10-04T03:00:00.000Z",
              },
              {
                size: "大盛",
                kcal: 900,
                protein: 28,
                fat: 30,
                carbohydrate: 130,
                salt: 3.2,
                others: [],
                firstRegisteredAt: "2026-10-04T03:00:00.000Z",
                valuesChangedAt: "2026-10-04T03:00:00.000Z",
              },
            ],
          },
          {
            name: "見本カレー",
            section: "期間限定",
            sizes: [
              {
                size: null,
                kcal: 800,
                protein: null,
                fat: null,
                carbohydrate: null,
                salt: null,
                others: [],
                firstRegisteredAt: "2026-10-04T03:00:00.000Z",
                valuesChangedAt: "2026-10-04T03:00:00.000Z",
              },
            ],
          },
        ],
        omittedItems: 0,
        source: {
          shop: "テスト食堂",
          url: "https://www.test.example/menu",
          checkedAt: "2026-10-04T03:00:00.000Z",
          expiresAt: "2026-10-11T03:00:00.000Z",
        },
        stale: false,
        working: false,
      });
    });

    test("品の一覧でも、知らない店・表に無い品・おかしな店の名前には、検索と同じ理由を返すこと", async () => {
      const list = [
        await exports.default.listMenu({ shop: "知らない食堂" }),
        await exports.default.listMenu({ shop: "テスト食堂", item: "ラーメン" }),
        await exports.default.listMenu({ shop: "https://test.example" }),
      ];
      expect(list).toMatchObject([
        { answer: "not_found", reason: "unknown_shop" },
        { answer: "not_found", reason: "not_on_menu", shop: "テスト食堂" },
        { answer: "failed", reason: "invalid_shop" },
      ]);
    });

    describe("設定のスイッチで全体を止めたとき", () => {
      test("登録済みの店にも知らない店にも stopped を返すこと", async () => {
        expect(await searchWithSwitch("true")).toEqual([allStopped, allStopped]);
      });

      test("品の一覧にも stopped を返すこと", async () => {
        expect(await listMenuWithSwitch("true")).toEqual(allStopped);
      });

      test("値を書き間違えていても、止まっているとみなすこと", async () => {
        expect(await searchWithSwitch("on")).toEqual([allStopped, allStopped]);
      });
    });

    describe("停止のデータベースを読めないとき", () => {
      beforeEach(async () => {
        vi.spyOn(console, "error").mockReturnValue();
        await runInDurableObject(getStopsDurableObject(env), (_, state) => {
          state.storage.sql.exec("DROP TABLE stop_ends");
        });
      });

      test("止まっているとみなすこと", async () => {
        expect(await search("テスト食堂", "見本丼")).toEqual(allStopped);
      });
    });
  });

  describe("呼び名と正式な名前が、違う店に当たるとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "テスト食堂", calledNames: ["見本亭"], menus: [sampleMenu(700)] });
      await seedShop({ name: "見本亭", menus: [sampleMenu(800)] });
    });

    test("どちらの値も返さず、店を選ばせること", async () => {
      expect(await search("見本亭", "見本丼")).toEqual({
        answer: "choose_shop",
        shops: ["テスト食堂", "見本亭"],
      });
    });
  });

  describe("前の表から、一部の品だけ値が変わったとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "テスト食堂",
        menus: [
          {
            readAt: "2026-09-01T00:00:00Z",
            items: [
              { name: "見本丼", sizes: [{ size: "並盛", kcal: 700 }] },
              { name: "見本カレー", sizes: [{ size: "大盛", kcal: 900 }] },
            ],
          },
          {
            readAt: "2026-10-01T00:00:00Z",
            items: [
              { name: "見本丼", sizes: [{ size: "並盛", kcal: 710 }] },
              { name: " 見本ｶﾚｰ", sizes: [{ size: "⼤盛", kcal: 900 }] },
              { name: "見本そば", sizes: [{ size: null, kcal: 400 }] },
            ],
          },
        ],
      });
    });

    test("値が変わった品だけ、変わった日が新しくなること", async () => {
      expect(await findDates("見本丼 並盛")).toEqual(["2026-09-01", "2026-10-01"]);
    });

    test("字の書き方だけが変わった品は、変わった日が動かないこと", async () => {
      expect(await findDates("見本カレー 大盛")).toEqual(["2026-09-01", "2026-09-01"]);
    });

    test("新しく載った品は、その表の日に登録したとすること", async () => {
      expect(await findDates("見本そば")).toEqual(["2026-10-01", "2026-10-01"]);
    });
  });

  describe("最後の表を取り消したとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "テスト食堂",
        menus: [
          { ...sampleMenu(700), readAt: "2026-10-02T00:00:00Z" },
          { ...sampleMenu(7000), readAt: "2026-10-04T00:00:00Z", isRetracted: true },
        ],
      });
    });

    test("取り消していない表の値を返し、日付にも取り消した表を使わないこと", async () => {
      expect(await search("テスト食堂", "見本丼")).toMatchObject({
        items: [{ sizes: [{ kcal: 700, valuesChangedAt: "2026-10-02T00:00:00.000Z" }] }],
        source: { checkedAt: "2026-10-02T00:00:00.000Z" },
      });
    });
  });

  describe("店に表が一度も無いとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "記録の無い食堂" });
      await seedShop({
        name: "取りに行けない食堂",
        failures: [
          { reason: "source_error", failedAt: "2026-10-06T00:00:00Z" },
          { reason: "source_error", failedAt: "2026-10-07T00:00:00Z" },
        ],
      });
      await seedShop({
        name: "公表の無い食堂",
        misses: [{ reason: "not_published", missedAt: "2026-10-07T12:00:00Z" }],
      });
    });

    test("失敗の記録が無ければ、not_published を返すこと", async () => {
      expect(await search("記録の無い食堂", "見本丼")).toEqual({
        answer: "not_found",
        reason: "not_published",
        shop: "記録の無い食堂",
        retryAfterSeconds: day,
      });
    });

    test("続けて2回取れなければ、2回目の2日後に聞き直す source_error を返すこと", async () => {
      expect(await search("取りに行けない食堂", "見本丼")).toEqual({
        answer: "failed",
        reason: "source_error",
        retryAfterSeconds: day,
      });
    });

    test("公表が無かった記録があれば、残りの時間を付けて not_published を返すこと", async () => {
      expect(await search("公表の無い食堂", "見本丼")).toMatchObject({
        reason: "not_published",
        retryAfterSeconds: day / 2,
      });
    });
  });
});

const search = async (shop: string, item: string): Promise<SearchAnswer> =>
  exports.default.search({ shop, item });

const findDates = async (item: string) => {
  const answer = await search("テスト食堂", item);
  const size = answer.answer === "found" ? answer.items[0]?.sizes[0] : undefined;
  return [size?.firstRegisteredAt.slice(0, 10), size?.valuesChangedAt.slice(0, 10)];
};

const sampleMenu = (kcal: number): SeedMenu => ({
  readAt: "2026-10-04T03:00:00Z",
  items: [{ name: "見本丼", sizes: [{ size: null, kcal }] }],
});

const allStopped = { answer: "not_found", reason: "stopped", retryAfterSeconds: null };

const rejected = {
  answer: "not_found",
  reason: "value_rejected",
  shop: "テスト食堂",
  retryAfterSeconds: null,
};

const searchWithSwitch = (value: string): Promise<SearchAnswer[]> =>
  runInDurableObject(getCatalogDurableObject(env), (_, state) => {
    const catalog = new CatalogDurableObject(state, { ...env, ALL_STOPPED: value });
    return Promise.all([
      catalog.search({ shop: "テスト食堂", item: "見本丼" }),
      catalog.search({ shop: "知らない食堂", item: "見本丼" }),
    ]);
  });

const listMenuWithSwitch = (value: string): Promise<MenuAnswer> =>
  runInDurableObject(getCatalogDurableObject(env), (_, state) =>
    new CatalogDurableObject(state, { ...env, ALL_STOPPED: value }).listMenu({
      shop: "テスト食堂",
    }),
  );
