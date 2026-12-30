import type { FoundShopItems } from "../search-shop-item";
import { createShopItemSize } from "./create-shop-item-size";

export const createFoundShopItems = (overrides?: Partial<FoundShopItems>): FoundShopItems => ({
  match: "exact",
  items: [{ name: "見本丼", section: undefined, sizes: [createShopItemSize()] }],
  omittedItems: 0,
  shop: "見本屋",
  url: "https://mihonya.example/nutrition.pdf",
  checkedAt: new Date("2026-12-01T00:00:00Z"),
  ...overrides,
});
