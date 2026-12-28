import { vi } from "vitest";
import * as module from "./index";

export const mockDecideMealFeedbackError = () =>
  vi.spyOn(module, "decideMealFeedback").mockImplementation(() => {
    throw new Error("伝えることを決められない");
  });
