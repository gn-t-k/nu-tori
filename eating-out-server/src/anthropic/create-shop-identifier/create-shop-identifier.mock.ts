import { vi } from "vitest";
import type { ShopIdentifier } from "../../domain/shop-identifier";
import * as module from "./index";

export const mockCreateShopIdentifierOk = (overrides: Partial<ShopIdentifier> = {}) =>
  vi.spyOn(module, "createShopIdentifier").mockReturnValue({
    model: "test-model",
    identify: async () => ({
      result: "answered",
      shops: [],
      usage: { inputTokens: 0, outputTokens: 0 },
    }),
    ...overrides,
  });
