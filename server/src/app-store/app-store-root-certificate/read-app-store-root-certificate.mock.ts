import { vi } from "vitest";
import * as module from "./index";

export const mockReadAppStoreRootCertificateOk = (rootCertificate: string) =>
  vi.spyOn(module, "readAppStoreRootCertificate").mockReturnValue(rootCertificate);
