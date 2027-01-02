import { describe, expect, test } from "vitest";
import { settlePhotographedShopItems } from "./settle-photographed-shop-items";

type Dish = Parameters<typeof settlePhotographedShopItems>[0][number];

const createDish = (name: string, overrides: Partial<Dish>): Dish => ({
  name,
  quantity: 1,
  unit: "皿",
  ingredients: [],
  shopItem: null,
  isPartlyLeft: false,
  shopSetName: null,
  ...overrides,
});

const createShopItem = (item: string): Dish["shopItem"] => ({
  shop: "見本屋",
  item,
  size: null,
  servings: 1,
});

const main = createDish("見本揚げ", { shopItem: createShopItem("見本揚げ定食") });
const rice = createDish("ご飯", { shopSetName: "見本揚げ定食" });
const coffee = createDish("コーヒー", { shopItem: createShopItem("コーヒー") });

const settle = (dishes: readonly Dish[]) =>
  settlePhotographedShopItems(dishes).map(
    ({ shopItem, includedInShopItem }) => shopItem?.item ?? includedInShopItem,
  );

describe("写真の料理の、店の品とセットに含まれる料理を決める", () => {
  test("セットに含まれる料理を、そのセットの品に結びつけること", () => {
    expect(settlePhotographedShopItems([main, rice, coffee])).toMatchObject([
      { shopItem: { item: "見本揚げ定食" }, includedInShopItem: undefined },
      { shopItem: null, includedInShopItem: "見本揚げ定食" },
      { shopItem: { item: "コーヒー" }, includedInShopItem: undefined },
    ]);
  });

  test("セットのどれかの料理を一部だけ残していれば、そのセットの公表値を使わないこと", () => {
    expect([
      settle([main, { ...rice, isPartlyLeft: true }, coffee]),
      settle([{ ...main, isPartlyLeft: true }, rice, coffee]),
    ]).toEqual([
      [undefined, undefined, "コーヒー"],
      [undefined, undefined, "コーヒー"],
    ]);
  });

  test("どの品のセットか分からない料理があれば、どの公表値も使わないこと", () => {
    expect(settle([{ ...main, shopItem: null }, rice, coffee])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  test("セットの主な料理にセットの名前も付いていても、店の品として扱うこと", () => {
    expect(settlePhotographedShopItems([{ ...main, shopSetName: "見本揚げ定食" }])).toMatchObject([
      { shopItem: { item: "見本揚げ定食" }, includedInShopItem: undefined },
    ]);
  });

  test("セットと分かる名前でなければ、含まれる料理とせず、別に数えること", () => {
    const bowl = createDish("見本丼", { shopItem: createShopItem("見本丼") });
    const soup = createDish("味噌汁", { shopSetName: "見本丼" });

    expect(settle([bowl, soup])).toEqual(["見本丼", undefined]);
  });

  test("主な料理が2つのセットでも、公表値は1回だけ使うこと", () => {
    const secondMain = createDish("見本焼き", { shopItem: createShopItem("見本揚げ定食") });

    expect(settlePhotographedShopItems([main, secondMain])).toMatchObject([
      { shopItem: { item: "見本揚げ定食" }, includedInShopItem: undefined },
      { shopItem: null, includedInShopItem: "見本揚げ定食" },
    ]);
  });

  test("同じ単品が2つあれば、どちらも店の品として扱うこと", () => {
    expect(settlePhotographedShopItems([coffee, coffee])).toMatchObject([
      { shopItem: { item: "コーヒー" } },
      { shopItem: { item: "コーヒー" } },
    ]);
  });

  test("どの品のものか分からない料理を一部だけ残していれば、どの公表値も使わないこと", () => {
    expect(settle([main, { ...rice, shopSetName: null, isPartlyLeft: true }, coffee])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  test("モーニングと御前はセットとし、クランチの付く単品はセットとしないこと", () => {
    const toast = createDish("トースト", { shopItem: createShopItem("見本モーニング") });
    const egg = createDish("ゆで卵", { shopSetName: "見本モーニング" });
    const burger = createDish("バーガー", { shopItem: createShopItem("クランチバーガー") });
    const potato = createDish("ポテト", { shopSetName: "クランチバーガー" });

    const tempura = createDish("天ぷら", { shopItem: createShopItem("見本御前") });
    const soup = createDish("味噌汁", { shopSetName: "見本御前" });

    expect(settle([toast, egg, tempura, soup, burger, potato])).toEqual([
      "見本モーニング",
      "見本モーニング",
      "見本御前",
      "見本御前",
      "クランチバーガー",
      undefined,
    ]);
  });
});
