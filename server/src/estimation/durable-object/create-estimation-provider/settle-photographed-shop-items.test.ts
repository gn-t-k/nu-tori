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
});
