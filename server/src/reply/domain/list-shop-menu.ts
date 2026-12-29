export type ListShopMenu = (query: ShopMenuQuery) => Promise<ShopMenuAnswer>;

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

export type ShopMenuSize = {
  size: string | undefined;
  energyKcal: number;
  proteinG: number | undefined;
  fatG: number | undefined;
  carbohydrateG: number | undefined;
};
