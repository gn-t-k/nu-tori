export type ListShopMenu = (query: ShopMenuQuery) => Promise<ShopMenuAnswer>;

// item を省けば、店の品を全部返す
export type ShopMenuQuery = { shop: string; item: string | undefined };

export type ShopMenuAnswer =
  | { type: "found"; shop: string; isStale: boolean; items: readonly ShopMenuItem[] }
  | { type: "choose_shop"; shops: readonly string[] }
  | { type: "not_on_menu"; shop: string }
  | { type: "pending" }
  | { type: "unavailable" };

export type ShopMenuItem = {
  name: string;
  section: string | undefined;
  sizes: readonly ShopMenuSize[];
};

// 店が公表していない栄養は undefined
export type ShopMenuSize = {
  size: string | undefined;
  energyKcal: number;
  proteinG: number | undefined;
  fatG: number | undefined;
  carbohydrateG: number | undefined;
};
