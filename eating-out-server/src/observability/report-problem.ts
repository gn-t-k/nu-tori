import { captureEvent } from "@sentry/cloudflare";

export type Problem =
  | "EatingOutAiAccountRefused"
  | "EatingOutDailyLookupLimitReached"
  | "EatingOutRechecksFailing";

export const reportProblem = (problem: Problem): void => {
  captureEvent({ exception: { values: [{ type: problem }] } });
};
