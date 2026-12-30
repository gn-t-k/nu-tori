import { flush } from "@sentry/cloudflare";
import { reportException } from "../observability/report-exception";

export const startWorkflow = <Params>(
  ctx: DurableObjectState,
  workflow: Workflow<Params>,
  params: Params,
  undo?: () => void,
): void => {
  ctx.waitUntil(
    workflow
      .create({ params })
      .catch((error: unknown) => {
        reportException("裏の作業を始められなかった", error);
        undo?.();
      })
      .then(() => flush(flushTimeLimitMs)),
  );
};

const flushTimeLimitMs = 2000;
