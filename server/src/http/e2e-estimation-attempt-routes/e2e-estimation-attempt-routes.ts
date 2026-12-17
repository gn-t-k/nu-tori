import { Hono } from "hono";
import { recordIdSchema } from "../../domain/record-id";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { authenticateAccount } from "../authenticate-account";
import { requireE2eAccess } from "../e2e-access";

export const e2eEstimationAttemptRoutes = new Hono<{ Bindings: Env }>().get(
  "/v1/e2e/meals/:mealId/last-estimation-attempt",
  requireE2eAccess,
  authenticateAccount,
  async (c) => {
    const mealId = recordIdSchema.safeParse(c.req.param("mealId"));
    if (!mealId.success) {
      return c.body(null, 400);
    }
    const conclusion = await getAccountDurableObject(
      c.env,
      c.var.accountId,
    ).findLastEstimationAttemptConclusionOfMeal(mealId.data);
    return c.json({
      lastEndedAttempt:
        conclusion === undefined
          ? null
          : {
              result: conclusion.result,
              errorType: "errorType" in conclusion ? conclusion.errorType : null,
            },
    });
  },
);
