import { vi } from "vitest";
import {
  mockEstimationProviderError,
  mockEstimationProviderOk,
} from "../../domain/estimation-provider.mock";
import * as module from "./index";

export const mockCreateEstimationProviderOk = (
  ...overrides: Parameters<typeof mockEstimationProviderOk>
) =>
  vi
    .spyOn(module, "createEstimationProvider")
    .mockReturnValue(mockEstimationProviderOk(...overrides));

export const mockCreateEstimationProviderError = (
  ...failure: Parameters<typeof mockEstimationProviderError>
) =>
  vi
    .spyOn(module, "createEstimationProvider")
    .mockReturnValue(mockEstimationProviderError(...failure));
