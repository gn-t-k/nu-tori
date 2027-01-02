import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type {
  SearchAnswer,
  SearchQuery,
} from "../../../../../eating-out-server/src/domain/search-answer";
import { createShopItemSearch } from "./create-shop-item-search";

const query = { shop: "見本屋", item: "見本丼 並盛" };

const found: Extract<SearchAnswer, { answer: "found" }> = {
  answer: "found",
  match: "exact",
  items: [
    {
      name: "見本丼",
      section: "丼もの",
      sizes: [
        {
          size: "並盛",
          kcal: 650,
          protein: 20.1,
          fat: 15.2,
          carbohydrate: 88.3,
          salt: null,
          others: [
            { nutrient: "食物繊維", amount: 1500, unit: "mg" },
            { nutrient: "ビタミンA", amount: 40, unit: "µg" },
            { nutrient: "ビタミンD", amount: 0.002, unit: "mg" },
            { nutrient: "ナトリウム", amount: 900, unit: "mg" },
            { nutrient: "カルシウム", amount: 12, unit: "%" },
          ],
          firstRegisteredAt: "2026-11-01T00:00:00.000Z",
          valuesChangedAt: "2026-11-20T00:00:00.000Z",
        },
      ],
    },
  ],
  omittedItems: 0,
  source: {
    shop: "見本屋",
    url: "https://mihonya.example/nutrition.pdf",
    checkedAt: "2026-12-01T00:00:00.000Z",
    expiresAt: "2027-01-01T00:00:00.000Z",
  },
  stale: false,
  working: false,
};

const findNutrients = async (eatingOut: object) => {
  const result = await createShopItemSearch(eatingOut, { accountId })(query);
  return result.type === "found" ? result.found.items[0]?.sizes[0]?.nutrients : undefined;
};

const withOthers = (
  others: (typeof found)["items"][number]["sizes"][number]["others"],
): SearchAnswer => ({
  ...found,
  items: found.items.map((item) => ({
    ...item,
    sizes: item.sizes.map((size) => ({ ...size, others })),
  })),
});

const mockEatingOut = (answer: (query: SearchQuery) => Promise<unknown>) => ({
  search: vi.fn<(query: SearchQuery) => Promise<unknown>>(answer),
});

const accountId = "見本のアカウント";

const unavailable = { type: "unavailable" };

describe("外食サーバーの検索", () => {
  let log: MockInstance<typeof console.log>;
  beforeEach(() => {
    log = vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  describe("店の品が見つかったとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => found);
    });

    test("店と品の言葉だけを渡し、公表値を成分表の栄養の名前と単位にして返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual({
        type: "found",
        found: {
          match: "exact",
          items: [
            {
              name: "見本丼",
              section: "丼もの",
              sizes: [
                {
                  size: "並盛",
                  valuesChangedAt: new Date("2026-11-20T00:00:00.000Z"),
                  nutrients: {
                    energy_kcal: 650,
                    protein_g: 20.1,
                    fat_g: 15.2,
                    carbohydrate_g: 88.3,
                    fiber_g: 1.5,
                    vitamin_a_ug: 40,
                    vitamin_d_ug: 2,
                  },
                },
              ],
            },
          ],
          omittedItems: 0,
          shop: "見本屋",
          url: "https://mihonya.example/nutrition.pdf",
          checkedAt: new Date("2026-12-01T00:00:00.000Z"),
        },
      });
      expect(eatingOut.search).toHaveBeenCalledExactlyOnceWith({
        ...query,
        requester: expect.stringMatching(/^[0-9a-f]{64}$/u),
      });
    });

    test("ログに、店と品の名前を出さないこと", async () => {
      await createShopItemSearch(eatingOut, { accountId })(query);

      expect(log).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ route: "eating_out_search", result: "found" }),
      );
      expect(JSON.stringify(log.mock.calls)).not.toContain("見本");
    });
  });

  describe("同じ栄養に当たる欄が2つある品のとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () =>
        withOthers([
          { nutrient: "食物繊維（総量）", amount: 6, unit: "g" },
          { nutrient: "食物繊維（水溶性）", amount: 1, unit: "g" },
          { nutrient: "カルシウム", amount: 120, unit: "mg" },
        ]),
      );
    });

    test("その栄養だけを持たせないこと", async () => {
      const nutrients = await findNutrients(eatingOut);

      expect(nutrients).toMatchObject({ energy_kcal: 650, calcium_mg: 120 });
      expect(nutrients).not.toHaveProperty("fiber_g");
    });
  });

  describe("同じ栄養に当たる2つの欄の、片方だけが使える単位のとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () =>
        withOthers([
          { nutrient: "食物繊維（総量）", amount: 30, unit: "%" },
          { nutrient: "食物繊維（水溶性）", amount: 1, unit: "g" },
        ]),
      );
    });

    test("使える単位のほうも持たせないこと", async () => {
      const nutrients = await findNutrients(eatingOut);

      expect(nutrients).toMatchObject({ energy_kcal: 650 });
      expect(nutrients).not.toHaveProperty("fiber_g");
    });
  });

  describe("確かめる期限を過ぎた値のとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => ({ ...found, stale: true }));
    });

    test("確かめた日を添えて返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toMatchObject({
        found: {
          checkedAt: new Date("2026-12-01T00:00:00.000Z"),
          items: [{ name: "見本丼" }],
        },
      });
    });
  });

  describe("店の品が見つからず、品の名前が添えられていたとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      const notFound: SearchAnswer = {
        answer: "not_found",
        reason: "not_on_menu",
        shop: "見本屋",
        retryAfterSeconds: null,
        itemNames: ["見本定食", "見本カレー"],
      };
      eatingOut = mockEatingOut(async () => notFound);
    });

    test("店の品の名前を返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual({
        type: "not_on_menu",
        menuItemNames: ["見本定食", "見本カレー"],
      });
    });
  });

  describe("知らない店のとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      const unknownShop: SearchAnswer = {
        answer: "not_found",
        reason: "unknown_shop",
        retryAfterSeconds: 60,
      };
      eatingOut = mockEatingOut(async () => unknownShop);
    });

    test("引けなかったと返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual(unavailable);
    });
  });

  describe("答えの形が違うとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => ({ ...found, source: { shop: "見本屋" } }));
    });

    test("投げずに、引けなかったと返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual(unavailable);
    });
  });

  describe("表の URL が https でないとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => ({
        ...found,
        source: { ...found.source, url: "javascript:alert(1)" },
      }));
    });

    test("引けなかったと返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual(unavailable);
    });
  });

  describe("呼び出しが失敗したとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => {
        throw new TypeError("見本屋の表が開けない");
      });
    });

    test("投げずに引けなかったと返し、ログには例外の種類だけを出すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId })(query)).toEqual(unavailable);
      expect(log).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ result: "threw", error: "TypeError" }),
      );
      expect(JSON.stringify(log.mock.calls)).not.toContain("見本");
    });
  });

  describe("時間の上限までに答えが来ないとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(() => new Promise(() => undefined));
    });

    test("待つのをやめて、引けなかったと返すこと", async () => {
      expect(await createShopItemSearch(eatingOut, { accountId, timeLimitMs: 10 })(query)).toEqual(
        unavailable,
      );
      expect(log).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ result: "timed_out" }));
    });
  });

  describe("つないだ相手に検索が無いとき", () => {
    test("投げずに、引けなかったと返すこと", async () => {
      expect(await createShopItemSearch({}, { accountId })(query)).toEqual(unavailable);
    });
  });
});
