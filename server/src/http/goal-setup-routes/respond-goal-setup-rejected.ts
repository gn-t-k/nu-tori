import { captureException } from "@sentry/cloudflare";
import type { Context } from "hono";
import type { GoalSetupRequestRejectedError } from "../../goal/domain/goal-setup-request-rejected-error";

export const respondGoalSetupRejected = (c: Context, error: GoalSetupRequestRejectedError) => {
  captureException(error);
  return c.json({ code: error.reason }, 422);
};
