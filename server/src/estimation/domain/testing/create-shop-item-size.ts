import type { ShopItemSize } from "../search-shop-item";

export const createShopItemSize = (overrides?: Partial<ShopItemSize>): ShopItemSize => ({
  size: "並盛",
  valuesChangedAt: new Date("2026-11-20T00:00:00Z"),
  nutrients: {
    energy_kcal: 650,
    protein_g: 20.1,
    fat_g: 15.2,
    carbohydrate_g: 88.3,
    salt_equivalent_g: 2.5,
  },
  ...overrides,
});
