import { captureException } from "@sentry/cloudflare";
import type { Context } from "hono";
import { match } from "ts-pattern";
import type { GoalRestNotFoundError } from "../../goal/domain/end-goal-rest";
import type { GoalSetupRequestRejectedError } from "../../goal/domain/goal-setup-request-rejected-error";

export const respondGoalSetupRejected = (
  c: Context,
  error: GoalSetupRequestRejectedError | GoalRestNotFoundError,
) => {
  captureException(error);
  const code: string = match(error)
    .with({ name: "GoalSetupRequestRejectedError" }, ({ reason }) => reason)
    .with({ name: "GoalRestNotFoundError" }, () => "rest_not_found")
    .exhaustive();
  return c.json({ code }, 422);
};
