import { makeSignature } from "better-auth/crypto";
import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { createPluginAuthentication } from "../../auth/plugin/create-plugin-authentication";
import { findAppleSub } from "../../auth/find-apple-sub";
import { authenticateAccount } from "../authenticate-account";
import { requireE2eAccess } from "../e2e-access";

// Apple のページを通せない確かめが、サインインを終えたブラウザのクッキーを受け取る口
export const e2ePluginSessionRoutes = new Hono<{
  Bindings: Env;
  Variables: { accountId: string };
}>().post("/v1/e2e/plugin-sessions", requireE2eAccess, authenticateAccount, async (c) => {
  const accountId = c.get("accountId");
  const { authCookies, internalAdapter, secret } = await createPluginAuthentication(
    c.env,
    c.req.url,
  ).$context;
  // 同意のときに、無料体験を使ったことがあるかを Apple の sub から調べる
  if ((await findAppleSub(c.env.DB, accountId)) === undefined) {
    await internalAdapter.createAccount({
      userId: accountId,
      providerId: "apple",
      accountId: `e2e-${accountId}`,
    });
  }
  const session = await internalAdapter.createSession(accountId);
  const { name, attributes } = authCookies.sessionToken;
  // Hono の署名つきのクッキーは、署名の作り方が Better Auth と違う
  setCookie(c, name, `${session.token}.${await makeSignature(session.token, secret)}`, {
    path: "/plugin",
    secure: attributes.secure === true,
    httpOnly: true,
    sameSite: "Lax",
  });
  return c.body(null, 201);
});
