import type { NutrientName } from "../../domain/food-composition/nutrient-name";

// 引けなかったときも投げない。どのわけでも、推定をそのまま続けるため
export type SearchShopItem = (query: ShopItemQuery) => Promise<ShopItemSearchResult>;

export type ShopItemSearchResult =
  | { type: "found"; found: FoundShopItems }
  | { type: "not_on_menu"; menuItemNames: readonly string[] }
  | { type: "unavailable" };

export type ShopItemQuery = { shop: string; item: string };

export type FoundShopItems = {
  // exact は品と大きさが1つに決まったこと、name は品名だけが合って大きさか欄が決まらないこと、similar は似た名前の品
  match: "exact" | "name" | "similar";
  items: readonly ShopItem[];
  omittedItems: number;
  shop: string;
  url: string;
  checkedAt: Date;
};

export type ShopItem = {
  name: string;
  section: string | undefined;
  sizes: readonly ShopItemSize[];
};

export type ShopItemSize = {
  size: string | undefined;
  valuesChangedAt: Date;
  // 店が公表していない栄養は、項目を持たない
  nutrients: Readonly<Partial<Record<NutrientName, number>>>;
};
