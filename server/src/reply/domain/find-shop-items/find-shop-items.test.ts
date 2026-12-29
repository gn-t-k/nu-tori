import { describe, expect, test } from "vitest";
import type { DaySituation } from "../../../day-situation/domain";
import type { ShopMenuAnswer, ShopMenuItem } from "../list-shop-menu";
import { findShopItems, type FoundShopItems } from "./find-shop-items";

describe("店の品を、次の食事に合わせて選ぶ", () => {
  test("使える量を残りの食事の数で割り、収まる品と大きさを、たんぱく質の多い順に返すこと", async () => {
    expect(readItems(await findShopItems(listMihonya, withLunchAndDinnerLeft, anyItem))).toEqual({
      selection: "fitting",
      items: ["見本定食: -（true）", "見本丼: 小盛（true）、並盛（true）"],
    });
  });

  test("1食になる品がどれも収まらなければ、汁物のような軽すぎる品を除き、軽い順に、超えると分かる形で返すこと", async () => {
    expect(readItems(await findShopItems(listMihonya, withLittleLeft, anyItem))).toEqual({
      selection: "lightest_because_nothing_fits",
      items: ["見本丼: 小盛（false）、並盛（false）、大盛（false）", "見本定食: -（false）"],
    });
  });

  test("目安が無ければ、収まるかを判断せずに返すこと", async () => {
    expect(
      readItems(
        await findShopItems(listMihonya, { ...withLunchAndDinnerLeft, guide: undefined }, anyItem),
      ),
    ).toEqual({
      selection: "not_judged",
      items: [
        "見本定食: -（undefined）",
        "見本丼: 小盛（undefined）、並盛（undefined）、大盛（undefined）",
      ],
    });
  });

  test("今日の食事が残っていなければ、収まるかを判断しないこと", async () => {
    expect(
      readItems(
        await findShopItems(
          listMihonya,
          { ...withLunchAndDinnerLeft, upcoming: upcomingOf([]) },
          anyItem,
        ),
      ).selection,
    ).toBe("not_judged");
  });

  test("品を尋ねられたら、軽い品も含めて、店の返した品をそのままの順で返すこと", async () => {
    expect(
      readItems(
        await findShopItems(listMihonya, withLunchAndDinnerLeft, { shop: "見本屋", item: "見本" }),
      ),
    ).toEqual({
      selection: "asked_item",
      items: [
        "見本汁: -（true）",
        "見本丼: 小盛（true）、並盛（true）、大盛（false）",
        "見本定食: -（true）",
      ],
    });
  });

  test("1食になる品が無い店では、軽い品から選ぶこと", async () => {
    expect(
      readItems(
        await findShopItems(async () => foundMenu([soup]), withLunchAndDinnerLeft, anyItem),
      ),
    ).toEqual({ selection: "fitting", items: ["見本汁: -（true）"] });
  });

  test("品が多ければ、12品までにして、省いた数を返すこと", async () => {
    expect(
      await findShopItems(async () => foundMenu(manyItems), withLunchAndDinnerLeft, anyItem),
    ).toMatchObject({ items: { length: 12 }, omittedItemCount: 3 });
  });

  test("品が見つからない答えは、そのまま返すこと", async () => {
    expect(
      await findShopItems(
        async () => ({ type: "choose_shop", shops: ["見本屋", "見本屋カフェ"] }),
        withLunchAndDinnerLeft,
        anyItem,
      ),
    ).toEqual({ type: "choose_shop", shops: ["見本屋", "見本屋カフェ"] });
  });
});

const anyItem = { shop: "見本屋", item: undefined };

const size = (name: string | undefined, energyKcal: number, proteinG: number) => ({
  size: name,
  energyKcal,
  proteinG,
  fatG: undefined,
  carbohydrateG: undefined,
});

const soup: ShopMenuItem = {
  name: "見本汁",
  section: undefined,
  sizes: [size(undefined, 90, 6)],
};

const foundMenu = (items: readonly ShopMenuItem[]): ShopMenuAnswer => ({
  type: "found",
  shop: "見本屋",
  isStale: false,
  items,
});

const listMihonya = async (): Promise<ShopMenuAnswer> =>
  foundMenu([
    soup,
    {
      name: "見本丼",
      section: undefined,
      sizes: [size("小盛", 480, 15), size("並盛", 650, 20), size("大盛", 900, 27)],
    },
    { name: "見本定食", section: undefined, sizes: [size(undefined, 700, 40)] },
  ]);

const manyItems = Array.from({ length: 15 }, (_, index) => ({
  name: `見本丼${index}`,
  section: undefined,
  sizes: [size(undefined, 500, 20)],
}));

const guide = { energyKcal: 1800, protein: 100, fat: 50, carbohydrate: 230 };

const upcomingOf = (slots: DaySituation["upcoming"]["slots"]): DaySituation["upcoming"] => ({
  slots,
  energy: undefined,
  usualDishes: [],
});

const withLunchAndDinnerLeft = {
  dayTotal: { energyKcal: 400, protein: 20, fat: 10, carbohydrate: 50 },
  guide,
  upcoming: upcomingOf(["昼", "夜"]),
};

const withLittleLeft = {
  dayTotal: { energyKcal: 1500, protein: 70, fat: 40, carbohydrate: 200 },
  guide,
  upcoming: upcomingOf(["夜"]),
};

const readItems = (found: FoundShopItems) => {
  if (found.type !== "found") {
    throw new Error("品が見つかっていない");
  }
  return {
    selection: found.selection,
    items: found.items.map(
      ({ name, sizes }) =>
        `${name}: ${sizes.map(({ size: sizeName, fits }) => `${sizeName ?? "-"}（${fits}）`).join("、")}`,
    ),
  };
};
