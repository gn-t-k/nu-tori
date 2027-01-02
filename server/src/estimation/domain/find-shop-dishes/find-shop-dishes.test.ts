import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LlmCallInvalidResponseError } from "../../../domain/llm-call-invalid-response-error";
import type { IdentifiedDish } from "../estimation-provider";
import type { SearchShopItem } from "../search-shop-item";
import { mockSearchShopItemError, mockSearchShopItemOk } from "../search-shop-item.mock";
import { createFoundShopItems } from "../testing/create-found-shop-items";
import { createShopItemSize } from "../testing/create-shop-item-size";
import { findShopDishes } from "./index";

const createDish = (overrides?: Partial<IdentifiedDish>): IdentifiedDish => ({
  name: "見本丼",
  quantity: 1,
  unit: "杯",
  ingredients: [
    {
      name: "ご飯",
      quantity: 250,
      unit: "g",
      edibleGrams: 250,
      foodCompositionQuery: "ご飯",
      nutritionLabel: undefined,
    },
  ],
  shopItem: { shop: "見本屋", item: "見本丼", size: "並盛", servings: 1 },
  ...overrides,
});

const createShopItem = (
  overrides: Partial<NonNullable<IdentifiedDish["shopItem"]>>,
): NonNullable<IdentifiedDish["shopItem"]> => ({
  shop: "見本屋",
  item: "見本丼",
  size: undefined,
  servings: 1,
  ...overrides,
});

const written = { text: "昼は見本屋の見本丼", correctedServings: undefined };

const findDishes = async (
  searchShopItem: SearchShopItem,
  ...[dishes, writtenAbout]: ParametersAfterFinder
) => {
  const matchShopItem = vi.fn<Finder["matchShopItem"]>();
  const { found } = await findShopDishes({ searchShopItem, matchShopItem }, dishes, writtenAbout);
  expect(matchShopItem).not.toHaveBeenCalled();
  return found.map(({ shopDish }) => shopDish);
};

type Finder = Parameters<typeof findShopDishes>[0];
type ParametersAfterFinder =
  Parameters<typeof findShopDishes> extends [Finder, ...infer Rest] ? Rest : never;

const findPublishedNames = async (search: SearchShopItem, dish: IdentifiedDish) =>
  (await findDishes(search, [dish], written)).map((found) => found?.name);

describe("店の公表値の料理を探す", () => {
  describe("品と大きさが1つに決まったとき", () => {
    let search: ReturnType<typeof mockSearchShopItemOk>;
    beforeEach(() => {
      search = mockSearchShopItemOk();
    });

    test("1食の値と出どころを持つ材料1つの料理に、食べた数を量として置き換えること", async () => {
      expect(
        await findDishes(
          search,
          [
            createDish({
              shopItem: createShopItem({ size: "並盛", servings: 0.5 }),
            }),
          ],
          written,
        ),
      ).toEqual([
        {
          name: "見本丼 並盛（見本屋）",
          quantity: 0.5,
          unit: "食",
          ingredients: [
            {
              name: "見本丼 並盛",
              quantity: 0.5,
              unit: "食",
              edibleGramsPerUnit: 1,
              nutrientSource: {
                type: "shop_published",
                publication: {
                  shop: "見本屋",
                  item: "見本丼",
                  section: undefined,
                  size: "並盛",
                  url: "https://mihonya.example/nutrition.pdf",
                  checkedAt: new Date("2026-12-01T00:00:00Z"),
                  valuesChangedAt: new Date("2026-11-20T00:00:00Z"),
                },
              },
              nutrients: {
                energy_kcal: 650,
                protein_g: 20.1,
                fat_g: 15.2,
                carbohydrate_g: 88.3,
                salt_equivalent_g: 2.5,
              },
            },
          ],
        },
      ]);
    });

    test("店の言葉と、大きさを付けた品の言葉で引くこと", async () => {
      await findDishes(search, [createDish()], written);

      expect(search).toHaveBeenCalledExactlyOnceWith({ shop: "見本屋", item: "見本丼 並盛" });
    });

    test("使う人が何食かを直してあれば、その数を量にすること", async () => {
      const [found] = await findDishes(search, [createDish()], {
        ...written,
        correctedServings: 2,
      });

      expect(found?.quantity).toBe(2);
      expect(found?.ingredients.map(({ quantity }) => quantity)).toEqual([2]);
    });

    test("料理ごとに、当たらない料理は undefined のまま、渡した順に返すこと", async () => {
      expect(
        (
          await findDishes(search, [createDish({ shopItem: undefined }), createDish()], written)
        ).map((found) => found?.name),
      ).toEqual([undefined, "見本丼 並盛（見本屋）"]);
    });
  });

  describe("引く前に、店の値を使わないと分かるとき", () => {
    let search: ReturnType<typeof mockSearchShopItemOk>;
    beforeEach(() => {
      search = mockSearchShopItemOk();
    });

    test("店の言葉が、書かれた文に無ければ引かないこと", async () => {
      expect(
        await findPublishedNames(
          search,
          createDish({ shopItem: createShopItem({ shop: "別の見本屋" }) }),
        ),
      ).toEqual([undefined]);
      expect(search).not.toHaveBeenCalled();
    });

    test("店の言葉が空白だけなら引かないこと", async () => {
      await findPublishedNames(search, createDish({ shopItem: createShopItem({ shop: " " }) }));

      expect(search).not.toHaveBeenCalled();
    });

    test("食べた数が 0 なら引かないこと", async () => {
      await findPublishedNames(search, createDish({ shopItem: createShopItem({ servings: 0 }) }));

      expect(search).not.toHaveBeenCalled();
    });

    test("栄養成分表示のある材料があれば、表示を先にして引かないこと", async () => {
      await findPublishedNames(
        search,
        createDish({
          ingredients: createDish().ingredients.map((ingredient) => ({
            ...ingredient,
            nutritionLabel: { basisGrams: 100, basisGramsEstimated: false, nutrients: {} },
          })),
        }),
      );

      expect(search).not.toHaveBeenCalled();
    });

    test("書かれた文の無い推定なら引かないこと", async () => {
      expect(await findDishes(search, [createDish()], undefined)).toEqual([undefined]);
      expect(search).not.toHaveBeenCalled();
    });
  });

  describe("引けなかったとき", () => {
    let search: ReturnType<typeof mockSearchShopItemError>;
    beforeEach(() => {
      search = mockSearchShopItemError();
    });

    test("当たらない料理として返すこと", async () => {
      expect(await findPublishedNames(search, createDish())).toEqual([undefined]);
    });
  });

  describe("店内用と持ち帰り用の値が見つかったとき", () => {
    let search: ReturnType<typeof mockSearchShopItemOk>;
    beforeEach(() => {
      search = mockSearchShopItemOk({
        items: [undefined, "持ち帰り"].map((section) => ({
          name: "見本丼",
          section,
          sizes: [createShopItemSize()],
        })),
      });
    });

    test("書かれた文に持ち帰りの言葉が無いときだけ、店内の値を使うこと", async () => {
      const texts = [
        "昼は見本屋の見本丼",
        "見本屋の見本丼を持ち帰って食べた",
        "見本屋の出前で見本丼",
      ];
      const found = await Promise.all(
        texts.map((text) => findDishes(search, [createDish()], { ...written, text })),
      );

      expect(found.map(([dish]) => dish !== undefined)).toEqual([true, false, false]);
    });
  });

  describe("見つかった品の大きさが1つに決まらないとき", () => {
    let search: ReturnType<typeof mockSearchShopItemOk>;
    beforeEach(() => {
      search = mockSearchShopItemOk({ match: "similar" });
    });

    test("当たらない料理として返すこと", async () => {
      expect(await findPublishedNames(search, createDish())).toEqual([undefined]);
    });
  });

  describe("書かれた品が、店の品の名前どおりでないとき", () => {
    let search: ReturnType<typeof vi.fn<SearchShopItem>>;
    let dish: IdentifiedDish;
    beforeEach(() => {
      search = vi.fn<SearchShopItem>(async ({ item }) =>
        item === "特製見本丼 並盛"
          ? { type: "found", found: createFoundShopItems({ items: [specialBowl] }) }
          : { type: "not_on_menu", menuItemNames: ["特製見本丼", "見本うどん"] },
      );
      dish = createDish();
    });

    const findWith = async (reply: Awaited<ReturnType<Finder["matchShopItem"]>>) => {
      const matchShopItem = vi.fn<Finder["matchShopItem"]>(async () => reply);
      const { found, matchShopItemsUsage } = await findShopDishes(
        { searchShopItem: search, matchShopItem },
        [dish, dish],
        written,
      );
      return {
        names: found.map(({ shopDish }) => shopDish?.name),
        usage: matchShopItemsUsage,
        requests: matchShopItem.mock.calls.map(([request]) => request),
      };
    };

    test("店の品の名前から選ばせ、選んだ品と書かれた大きさで引き直すこと", async () => {
      expect(await findWith(R.succeed({ output: { itemName: "特製見本丼" }, usage }))).toEqual({
        names: ["特製見本丼 並盛（見本屋）", "特製見本丼 並盛（見本屋）"],
        usage: { type: "uncached", inputTokens: 1800, outputTokens: 40 },
        requests: [matchRequest, matchRequest],
      });
    });

    test("1つに決まらなければ引き直さず、当たらない料理にすること", async () => {
      expect(await findWith(R.succeed({ output: { itemName: undefined }, usage }))).toMatchObject({
        names: [undefined, undefined],
        usage: { inputTokens: 1800 },
      });
      expect(search).toHaveBeenCalledTimes(2);
    });

    test("店の品に無い名前を選んだら引き直さず、当たらない料理にすること", async () => {
      expect(
        await findWith(R.succeed({ output: { itemName: "見本ラーメン" }, usage })),
      ).toMatchObject({ names: [undefined, undefined] });
      expect(search).toHaveBeenCalledTimes(2);
    });

    test("単品とセットを取り違えて選んだら引き直さず、当たらない料理にすること", async () => {
      dish = createDish({ shopItem: createShopItem({ item: "見本丼セット" }) });

      expect(
        await findWith(R.succeed({ output: { itemName: "特製見本丼" }, usage })),
      ).toMatchObject({
        names: [undefined, undefined],
      });
      expect(search).toHaveBeenCalledTimes(2);
    });

    test("かなの書き方だけが違う品を選んだら、引き直すこと", async () => {
      dish = createDish({ shopItem: createShopItem({ item: "ウドン" }) });

      await findWith(R.succeed({ output: { itemName: "見本うどん" }, usage }));
      expect(search.mock.lastCall?.[0]).toMatchObject({
        item: expect.stringContaining("見本うどん"),
      });
    });

    test("書かれた品と重なる言葉の無い品を選んだら、当たらない料理にすること", async () => {
      dish = createDish({ shopItem: createShopItem({ item: "ナポリタン" }) });

      expect(
        await findWith(R.succeed({ output: { itemName: "特製見本丼" }, usage })),
      ).toMatchObject({
        names: [undefined, undefined],
      });
      expect(search).toHaveBeenCalledTimes(2);
    });

    test("選ぶ呼び出しが失敗したら、使ったトークンを残して、当たらない料理にすること", async () => {
      expect(await findWith(R.fail(new LlmCallInvalidResponseError({ usage })))).toMatchObject({
        names: [undefined, undefined],
        usage: { type: "uncached", inputTokens: 1800, outputTokens: 40 },
      });
    });
  });
});

const usage = { type: "uncached", inputTokens: 900, outputTokens: 20 } as const;

const specialBowl = {
  name: "特製見本丼",
  section: undefined,
  sizes: [createShopItemSize()],
};

const matchRequest = {
  writtenText: "昼は見本屋の見本丼",
  item: "見本丼",
  size: "並盛",
  menuItemNames: ["特製見本丼", "見本うどん"],
};
