import { env, introspectWorkflow, runInDurableObject } from "cloudflare:test";
import { vi } from "vitest";
import { getCatalogDurableObject } from "../durable-object/get-catalog-durable-object";

export const watchBackgroundWork = async (): Promise<() => Promise<void>> => {
  const introspectors = await Promise.all(
    [env.RECHECK_MENU, env.LOOK_UP_SHOP, env.RESEARCH_MENU].map(introspectWorkflow),
  );
  for (const introspector of introspectors) {
    await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
  }
  const waitUntilSpy = await runInDurableObject(getCatalogDurableObject(env), (_, state) =>
    vi.spyOn(state, "waitUntil"),
  );
  const finishWaitUntil = () =>
    runInDurableObject(getCatalogDurableObject(env), async () => {
      const works = waitUntilSpy.mock.calls.map(([work]) => work);
      if (works.length === 0) throw new Error("裏の作業が1つも始まっていない");
      await Promise.all(works);
    });
  return async () => {
    // 前の種類の作業が、次の種類の作業を始めることがある
    for (const introspector of introspectors) {
      await finishWaitUntil();
      for (const instance of await introspector.get()) await instance.waitForStatus("complete");
    }
    await finishWaitUntil();
    for (const introspector of introspectors) await introspector.dispose();
  };
};
