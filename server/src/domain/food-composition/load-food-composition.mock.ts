import { vi } from "vitest";
import * as module from "./load-food-composition";

export const mockLoadFoodCompositionError = (error: Error) => {
  return vi.spyOn(module, "loadFoodComposition").mockImplementation(() => {
    throw error;
  });
};
