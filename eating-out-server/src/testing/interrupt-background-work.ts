import { abortAllDurableObjects, introspectWorkflow } from "cloudflare:test";
import { vi } from "vitest";

// 消えた Workflow の作業は、Durable Object からは分からないので、切れたとみなす時間だけ進める
export const interruptBackgroundWork = async (
  workflow: Workflow,
  start: () => Promise<void>,
): Promise<void> => {
  const introspector = await introspectWorkflow(workflow);
  await start();
  await introspector.dispose();
  await abortAllDurableObjects();
  vi.advanceTimersByTime(10 * 60 * 1000);
};
