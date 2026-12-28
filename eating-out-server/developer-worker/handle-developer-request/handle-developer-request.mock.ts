import { vi } from "vitest";
import * as module from "./index";

export const mockHandleDeveloperRequestError = (error: Error) =>
  vi.spyOn(module, "handleDeveloperRequest").mockRejectedValue(error);
