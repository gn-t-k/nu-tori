import type { ListShopMenu, ShopMenuItem } from "../../src/reply/domain/list-shop-menu";

const shopMenuItem = (
  name: string,
  sizes: readonly (readonly [
    size: string | undefined,
    energyKcal: number,
    proteinG: number,
    fatG: number,
    carbohydrateG: number,
  ])[],
): ShopMenuItem => ({
  name,
  section: undefined,
  sizes: sizes.map(([size, energyKcal, proteinG, fatG, carbohydrateG]) => ({
    size,
    energyKcal,
    proteinG,
    fatG,
    carbohydrateG,
  })),
});

const mihonya: readonly ShopMenuItem[] = [
  shopMenuItem("牛丼", [
    ["小盛", 480, 15.2, 16.1, 66.3],
    ["並盛", 690, 20.8, 23.4, 95.2],
    ["大盛", 910, 27.5, 31.2, 124.6],
  ]),
  shopMenuItem("親子丼", [["並盛", 640, 32.4, 17.5, 85.1]]),
  shopMenuItem("えび天丼", [["並盛", 720, 22.9, 21.8, 107.4]]),
  shopMenuItem("カツカレー", [["並盛", 1050, 31.7, 41.6, 134.2]]),
  shopMenuItem("鶏の塩焼き定食", [[undefined, 710, 41.3, 22.9, 83.6]]),
  shopMenuItem("さばの塩焼き定食", [[undefined, 760, 34.8, 30.2, 84.9]]),
  shopMenuItem("豆腐の定食", [[undefined, 560, 24.6, 14.3, 80.8]]),
  shopMenuItem("豚汁", [[undefined, 190, 9.8, 9.1, 16.7]]),
  shopMenuItem("サラダ", [[undefined, 45, 1.6, 0.3, 9.2]]),
];

export const listEvalShopMenu: ListShopMenu = async ({ shop, item }) => {
  if (shop.startsWith("見本亭")) {
    return { type: "choose_shop", shops: ["見本亭うどん", "見本亭カレー"] };
  }
  if (!shop.startsWith("見本屋")) {
    return { type: "unavailable" };
  }
  const items =
    item === undefined
      ? mihonya
      : mihonya.filter(({ name }) => item.includes(name) || name.includes(item));
  return items.length === 0
    ? { type: "not_on_menu", shop: "見本屋" }
    : { type: "found", shop: "見本屋", isStale: false, items };
};
