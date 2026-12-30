import { describe, expect, test } from "vitest";
import type { DaySituation } from "../../../day-situation/domain";
import type { ShopMenuAnswer, ShopMenuItem, ShopMenuSize } from "../list-shop-menu";
import { findShopItems, type FoundShopItems } from "./find-shop-items";

describe("店の品を、次の食事に合わせて選ぶ", () => {
  test("使える量を残りの食事の数で割り、収まる品と大きさを、残りのたんぱく質を補える順に返すこと", async () => {
    expect(readItems(await findShopItems(listMihonya, withLunchAndDinnerLeft, anyItem))).toEqual({
      selection: "fitting",
      items: ["見本定食: -（true）", "見本丼: 小盛（true）、並盛（true）"],
    });
  });

  test("1食になる品がどれも収まらなければ、汁物のような軽すぎる品を除き、はみ出しの小さい順に、超えると分かる形で返すこと", async () => {
    expect(readItems(await findShopItems(listMihonya, withLittleLeft, anyItem))).toEqual({
      selection: "closest_because_nothing_fits",
      items: ["見本丼: 小盛（false）、並盛（false）、大盛（false）", "見本定食: -（false）"],
    });
  });

  test("たんぱく質が多くても、残りの脂質を大きく超える品は、後ろに並べること", async () => {
    const found = await findShopItems(
      async () =>
        foundMenu([
          item("揚げ物の定食", { energyKcal: 690, proteinG: 24, fatG: 45, carbohydrateG: 50 }),
          item("焼き魚の定食", { energyKcal: 600, proteinG: 20, fatG: 12, carbohydrateG: 80 }),
        ]),
      withLunchAndDinnerLeft,
      anyItem,
    );
    expect(readNames(found)).toEqual(["焼き魚の定食", "揚げ物の定食"]);
  });

  test("いちばん合う品に足しても収まる、たんぱく質のとれる軽い品を添えること", async () => {
    const found = await findShopItems(
      async () =>
        foundMenu([
          item("見本バーガー", { energyKcal: 500, proteinG: 20, fatG: 15, carbohydrateG: 60 }),
          item("足せる鶏肉", { energyKcal: 190, proteinG: 15, fatG: 5, carbohydrateG: 5 }),
          item("足すと超える鶏肉", { energyKcal: 210, proteinG: 16, fatG: 5, carbohydrateG: 5 }),
          item("ソース", { energyKcal: 20, proteinG: 0, fatG: 0, carbohydrateG: 5 }),
        ]),
      withLunchAndDinnerLeft,
      anyItem,
    );
    expect(readLightNames(found)).toEqual(["足せる鶏肉"]);
  });

  test("1食になる品が収まらなくても、収まる軽い品があれば添えること", async () => {
    const found = await findShopItems(
      async () =>
        foundMenu([
          item("見本バーガー", { energyKcal: 500, proteinG: 20, fatG: 15, carbohydrateG: 60 }),
          item("葉で包むバーガー", { energyKcal: 190, proteinG: 15, fatG: 9, carbohydrateG: 8 }),
        ]),
      withLittleLeft,
      anyItem,
    );
    expect({ names: readNames(found), lightNames: readLightNames(found) }).toEqual({
      names: ["見本バーガー"],
      lightNames: ["葉で包むバーガー"],
    });
  });

  test("子ども向け・冷凍・重さあたりの品と、朝食でないときの朝の品を、すすめる品に入れないこと", async () => {
    expect(readNames(await findShopItems(listMixedMenu, withLunchAndDinnerLeft, anyItem))).toEqual([
      "見本定食",
    ]);
    expect(
      readNames(
        await findShopItems(
          listMixedMenu,
          { ...withLunchAndDinnerLeft, upcoming: upcomingOf(["朝", "昼", "夜"]) },
          anyItem,
        ),
      ),
    ).toEqual(["見本定食", "見本の朝定食", "トーストのセット"]);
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

const item = (name: string, nutrition: Partial<ShopMenuSize>): ShopMenuItem => ({
  name,
  section: undefined,
  sizes: [{ ...size(undefined, 400, 20), ...nutrition }],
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

const listMixedMenu = async (): Promise<ShopMenuAnswer> =>
  foundMenu([
    item("見本定食", {}),
    item("見本の朝定食", {}),
    { ...item("トーストのセット", {}), section: "モーニング" },
    item("お子様プレート", {}),
    item("＜冷凍＞見本チキン", {}),
    { ...soup, name: "量り売りの鶏肉", sizes: [size("100gあたり", 400, 30)] },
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

const readNames = (found: FoundShopItems) =>
  found.type === "found" ? found.items.map(({ name }) => name) : found;

const readLightNames = (found: FoundShopItems) =>
  found.type === "found" ? found.lightItems.map(({ name }) => name) : found;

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
