import { env, runInDurableObject } from "cloudflare:test";
import { vi } from "vitest";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";

export const watchBackgroundWork = (): Promise<() => Promise<void>> =>
  runInDurableObject(getCatalogDurableObject(env), (_, state) => {
    const waitUntilSpy = vi.spyOn(state, "waitUntil");
    return () =>
      runInDurableObject(getCatalogDurableObject(env), async () => {
        const works = waitUntilSpy.mock.calls.map(([work]) => work);
        if (works.length === 0) throw new Error("裏の作業が1つも始まっていない");
        await Promise.all(works);
      });
  });
