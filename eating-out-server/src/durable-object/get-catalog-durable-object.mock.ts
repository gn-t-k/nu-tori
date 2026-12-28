import { vi } from "vitest";
import * as module from "./get-catalog-durable-object";

export const mockGetCatalogDurableObjectError = (error: Error) =>
  vi.spyOn(module, "getCatalogDurableObject").mockImplementation(() => {
    throw error;
  });
