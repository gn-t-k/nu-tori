import { Hono } from "hono";
import { createAuthentication } from "../../auth/create-authentication";
import { createPlaceholderUser } from "../../auth/create-placeholder-user";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { requireE2eAccess, resolveRequestedAt } from "../e2e-access";

export const e2eSessionRoutes = new Hono<{ Bindings: Env }>().post(
  "/v1/e2e/sessions",
  requireE2eAccess,
  async (c) => {
    const { internalAdapter } = await createAuthentication(c.env, c.req.url).$context;
    const user = await internalAdapter.createUser(
      createPlaceholderUser(),
      // 入口の検査（validateUserInfo）は設定していないが、引数としては要る
      { method: "e2e" },
    );
    const session = await internalAdapter.createSession(user.id);
    await getAccountDurableObject(c.env, user.id).recordFirstSignIn({
      signedInAt: await resolveRequestedAt(c.env, (name) => c.req.header(name)),
      timeZone: undefined,
      isFreeTrialUsedByEarlierAccount: false,
      agreedTermsVersion: undefined,
    });
    return c.json({ sessionToken: session.token, accountId: user.id }, 201);
  },
);
