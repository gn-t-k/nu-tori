import { vi } from "vitest";
import type { SearchShopItem } from "./search-shop-item";
import { createFoundShopItems } from "./testing/create-found-shop-items";

export const mockSearchShopItemOk = (...overrides: Parameters<typeof createFoundShopItems>) =>
  vi.fn<SearchShopItem>(async () => ({ type: "found", found: createFoundShopItems(...overrides) }));

export const mockSearchShopItemError = () =>
  vi.fn<SearchShopItem>(async () => ({ type: "unavailable" }));
