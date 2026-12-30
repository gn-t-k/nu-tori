import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { MenuAnswer } from "../../../../../eating-out-server/src/domain/search-answer";
import { createShopMenuList } from "./create-shop-menu-list";

const accountId = "見本のアカウント";
const requester = expect.stringMatching(/^[0-9a-f]{64}$/u);

describe("外食サーバーの店の品の一覧", () => {
  let log: MockInstance<typeof console.log>;
  beforeEach(() => {
    log = vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  describe("店の品が見つかったとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => found);
    });

    test("品を挙げていなければ店の名前だけを渡し、公表値を大きさごとに返すこと", async () => {
      expect(await createShopMenuList(eatingOut, { accountId })(wholeMenu)).toEqual({
        type: "found",
        shop: "見本屋",
        isStale: true,
        items: [
          {
            name: "見本丼",
            section: undefined,
            sizes: [
              {
                size: "並盛",
                energyKcal: 650,
                proteinG: 20.1,
                fatG: undefined,
                carbohydrateG: 88.3,
              },
            ],
          },
        ],
      });
      expect(eatingOut.listMenu.mock.calls).toEqual([[{ shop: "見本屋", requester }]]);
    });

    test("品を挙げていれば、品の名前も渡すこと", async () => {
      await createShopMenuList(eatingOut, { accountId })(oneItem);

      expect(eatingOut.listMenu.mock.calls).toEqual([
        [{ shop: "見本屋", item: "見本丼", requester }],
      ]);
    });

    test("ログに、店と品の名前を出さないこと", async () => {
      await createShopMenuList(eatingOut, { accountId })(oneItem);

      expect(log.mock.calls).toEqual([
        [expect.objectContaining({ route: "eating_out_menu", result: "found" })],
      ]);
      expect(JSON.stringify(log.mock.calls)).not.toContain("見本");
    });
  });

  describe("店の品が見つからなかったとき", () => {
    let answerOf: (answer: unknown) => ReturnType<ReturnType<typeof createShopMenuList>>;
    beforeEach(() => {
      answerOf = (answer) =>
        createShopMenuList(
          mockEatingOut(async () => answer),
          { accountId },
        )(wholeMenu);
    });

    test("店が決まらなければ、候補の店を返すこと", async () => {
      expect(await answerOf(chooseShop)).toEqual({
        type: "choose_shop",
        shops: ["見本屋", "見本屋カフェ"],
      });
    });

    test("店の表に品が無ければ、店の名前を添えて返すこと", async () => {
      expect(await answerOf(notOnMenu)).toEqual({ type: "not_on_menu", shop: "見本屋" });
    });

    test("調べているところなら、そうと分かる答えを返すこと", async () => {
      expect(await answerOf(pending)).toEqual({ type: "pending" });
    });

    test("知らない形の答えなら、分からないと返すこと", async () => {
      expect(await answerOf(unknownAnswer)).toEqual({ type: "unavailable" });
    });
  });

  describe("例外が届いたとき", () => {
    let eatingOut: ReturnType<typeof mockEatingOut>;
    beforeEach(() => {
      eatingOut = mockEatingOut(async () => {
        throw new TypeError("見本屋を読めない");
      });
    });

    test("分からないと返し、例外の種類だけをログに出すこと", async () => {
      expect(await createShopMenuList(eatingOut, { accountId })(wholeMenu)).toEqual({
        type: "unavailable",
      });
      expect(log.mock.calls).toEqual([
        [expect.objectContaining({ result: "threw", error: "TypeError" })],
      ]);
      expect(JSON.stringify(log.mock.calls)).not.toContain("見本");
    });
  });

  describe("答えが返らないとき", () => {
    let listShopMenu: ReturnType<typeof createShopMenuList>;
    beforeEach(() => {
      listShopMenu = createShopMenuList(
        mockEatingOut(async () => new Promise(() => {})),
        { accountId, timeLimitMs: 10 },
      );
    });

    test("時間の上限で待つのをやめ、分からないと返すこと", async () => {
      expect(await listShopMenu(wholeMenu)).toEqual({ type: "unavailable" });
    });
  });

  test("外食サーバーにつながっていなければ、分からないと返すこと", async () => {
    expect(await createShopMenuList({}, { accountId })(wholeMenu)).toEqual({ type: "unavailable" });
  });
});

const wholeMenu = { shop: "見本屋", item: undefined };
const oneItem = { shop: "見本屋", item: "見本丼" };

const mockEatingOut = (answer: () => Promise<unknown>) => ({
  listMenu: vi.fn<(query: { shop?: string; item?: string }) => Promise<unknown>>(answer),
});

const chooseShop: MenuAnswer = { answer: "choose_shop", shops: ["見本屋", "見本屋カフェ"] };
const notOnMenu: MenuAnswer = {
  answer: "not_found",
  reason: "not_on_menu",
  shop: "見本屋",
  retryAfterSeconds: null,
};
const pending: MenuAnswer = { answer: "pending", retryAfterSeconds: 60 };
const unknownAnswer = { answer: "found" };

const found: Extract<MenuAnswer, { answer: "found" }> = {
  answer: "found",
  items: [
    {
      name: "見本丼",
      section: null,
      sizes: [
        {
          size: "並盛",
          kcal: 650,
          protein: 20.1,
          fat: null,
          carbohydrate: 88.3,
          salt: null,
          others: [],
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
  stale: true,
  working: false,
};
