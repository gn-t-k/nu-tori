import { isAPIError } from "better-auth/api";
import { type Context, Hono } from "hono";
import { csrf } from "hono/csrf";
import { createPluginAuthentication } from "../../auth/create-plugin-authentication";
import { pluginPaths } from "../../auth/plugin-paths";
import { currentTermsVersion } from "../../terms-agreement/domain/terms-version";
import { recordFirstSignIn } from "../record-first-sign-in";
import { readSignedOAuthQuery } from "./read-signed-oauth-query";
import { renderConsentPage } from "./render-consent-page";
import { renderErrorPage } from "./render-error-page";
import { renderSignInPage } from "./render-sign-in-page";
import { requirePluginServed } from "./require-plugin-served";
import { respondPluginPage } from "./respond-plugin-page";
import { servePluginMcp } from "./serve-plugin-mcp";

type PluginEnv = { Bindings: Env; Variables: { accountId: string } };

const serveAuthentication = (c: Context<PluginEnv>): Promise<Response> =>
  createPluginAuthentication(c.env, c.req.url).handler(c.req.raw);

const respondFlowBroken = (c: Context<PluginEnv>) => respondPluginPage(c, renderErrorPage(), 400);

// 開ける経路はここに並べたものだけにする。Better Auth は、クライアントの登録と管理、セッションと同意の一覧、/oauth2/consent なども持つが、出さない。同意は下の pluginPaths.consent だけが受けるので、使い始めの記録を飛ばせない
export const pluginRoutes = new Hono<PluginEnv>()
  .use("/plugin/*", requirePluginServed)
  .use("/.well-known/*", requirePluginServed)
  .get("/.well-known/oauth-protected-resource", serveAuthentication)
  .get(`/.well-known/oauth-protected-resource${pluginPaths.mcp}`, serveAuthentication)
  .get(`/.well-known/oauth-authorization-server${pluginPaths.auth}`, serveAuthentication)
  .get(`${pluginPaths.auth}/.well-known/oauth-authorization-server`, serveAuthentication)
  .get(`${pluginPaths.auth}/jwks`, serveAuthentication)
  .get(`${pluginPaths.auth}/oauth2/authorize`, serveAuthentication)
  .post(`${pluginPaths.auth}/oauth2/token`, serveAuthentication)
  .post(`${pluginPaths.auth}/oauth2/revoke`, serveAuthentication)
  .on(["GET", "POST"], `${pluginPaths.auth}/callback/apple`, serveAuthentication)
  .all(pluginPaths.mcp, servePluginMcp)
  .get(pluginPaths.error, respondFlowBroken)
  .get(pluginPaths.signIn, async (c) => {
    const oauthQuery = new URL(c.req.url).search.slice(1);
    const { secret } = await createPluginAuthentication(c.env, c.req.url).$context;
    const request = await readSignedOAuthQuery(oauthQuery, secret);
    return request === undefined
      ? respondFlowBroken(c)
      : respondPluginPage(c, renderSignInPage({ clientId: request.clientId, oauthQuery }));
  })
  .post(pluginPaths.signIn, csrf(), async (c) => {
    const authentication = createPluginAuthentication(c.env, c.req.url);
    const { secret } = await authentication.$context;
    const { oauthQuery } = await readForm(c);
    if ((await readSignedOAuthQuery(oauthQuery, secret)) === undefined) {
      return respondFlowBroken(c);
    }
    // oauth_query は、サインインのあとに authorize の続きへ進むために認可サーバーが読む。callbackURL は、続きが無いときだけ使われる
    const body = {
      provider: "apple" as const,
      callbackURL: pluginPaths.error,
      errorCallbackURL: pluginPaths.error,
      oauth_query: oauthQuery,
    };
    const { headers, response } = await authentication.api.signInSocial({
      body,
      headers: c.req.raw.headers,
      returnHeaders: true,
    });
    if (response.url === undefined) {
      throw new Error("Apple のサインインの URL が無い");
    }
    for (const cookie of headers.getSetCookie()) {
      c.header("set-cookie", cookie, { append: true });
    }
    return c.redirect(response.url, 303);
  })
  .get(pluginPaths.consent, async (c) => {
    const oauthQuery = new URL(c.req.url).search.slice(1);
    const authentication = createPluginAuthentication(c.env, c.req.url);
    const { secret } = await authentication.$context;
    const request = await readSignedOAuthQuery(oauthQuery, secret);
    const session = await authentication.api.getSession({ headers: c.req.raw.headers });
    if (request === undefined || session === null) {
      return respondFlowBroken(c);
    }
    const client = await ignoreRejection(
      authentication.api.getOAuthClientPublic({
        query: { client_id: request.clientId },
        headers: c.req.raw.headers,
      }),
    );
    return client === undefined
      ? respondFlowBroken(c)
      : respondPluginPage(
          c,
          renderConsentPage({ ...request, clientName: client.client_name, oauthQuery }),
        );
  })
  .post(pluginPaths.consent, csrf(), async (c) => {
    const authentication = createPluginAuthentication(c.env, c.req.url);
    const { secret } = await authentication.$context;
    const { oauthQuery, decision } = await readForm(c);
    const request = await readSignedOAuthQuery(oauthQuery, secret);
    const session = await authentication.api.getSession({ headers: c.req.raw.headers });
    if (request === undefined || session === null) {
      return respondFlowBroken(c);
    }
    const accept = decision === "accept";
    // 同意の行を書く前に記録する。あとにすると、記録に失敗したとき、使い始めていないのにつながったアカウントが残る
    if (accept) {
      await recordFirstSignIn(c.env, session.user.id, {
        timeZone: "Asia/Tokyo",
        agreedTermsVersion: currentTermsVersion,
      });
    }
    const consented = await ignoreRejection(
      authentication.api.oauth2Consent({
        body: { accept, oauth_query: oauthQuery },
        headers: c.req.raw.headers,
      }),
    );
    return consented === undefined ? respondFlowBroken(c) : c.redirect(consented.url, 303);
  });

const readForm = async (c: Context) => {
  const form = await c.req.parseBody();
  const { oauth_query: oauthQuery, decision } = form;
  return { oauthQuery: typeof oauthQuery === "string" ? oauthQuery : "", decision };
};

// 認可サーバーが断ったもの（相手が無い、セッションが切れたなど）は undefined にし、障害は投げる
const ignoreRejection = <T>(result: Promise<T>): Promise<T | undefined> =>
  result.catch((error: unknown) => {
    if (isAPIError(error) && error.statusCode < 500) {
      return undefined;
    }
    throw error;
  });
