import { vi } from "vitest";
import { mockSearchShopItemError, mockSearchShopItemOk } from "../../domain/search-shop-item.mock";
import * as module from "./index";

export const mockCreateShopItemSearchOk = (...overrides: Parameters<typeof mockSearchShopItemOk>) =>
  vi.spyOn(module, "createShopItemSearch").mockReturnValue(mockSearchShopItemOk(...overrides));

export const mockCreateShopItemSearchError = () =>
  vi.spyOn(module, "createShopItemSearch").mockReturnValue(mockSearchShopItemError());
