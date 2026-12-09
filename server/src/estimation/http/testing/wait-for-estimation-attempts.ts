import { vi } from "vitest";
import { readRows } from "../../../http/sync-routes/testing/read-rows";

export const waitForEstimationAttempts = (accountId: string, count: number) =>
  vi.waitFor(async () => {
    const attempts = await readRows(accountId, "SELECT id FROM estimation_attempts");
    if (attempts.length < count) {
      throw new Error(`試みがまだ ${attempts.length} 個`);
    }
  });
