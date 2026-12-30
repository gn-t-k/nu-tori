import { env } from "cloudflare:workers";
import { base64url } from "jose";
import { z } from "zod";
import { app } from "../../app";
import { type PluginBrowser, createPluginBrowser, pluginOrigin } from "./create-plugin-browser";

export type PluginClient = { clientId: string; redirectUri: string };

const codeVerifier = "test-code-verifier-0123456789-0123456789-0123456789";

const requestAuthorization = async (
  browser: PluginBrowser,
  client: PluginClient,
  overrides: Record<string, string | undefined> = {},
): Promise<Response> => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: "code",
    scope: "records offline_access",
    state: "client-state",
    code_challenge: await computeCodeChallenge(codeVerifier),
    code_challenge_method: "S256",
    resource: `${pluginOrigin}/plugin/mcp`,
    ...overrides,
  })) {
    if (value !== undefined) query.set(name, value);
  }
  return browser.get(`/plugin/auth/oauth2/authorize?${query.toString()}`);
};

const readRedirect = (response: Response): URL =>
  new URL(response.headers.get("location") ?? "", pluginOrigin);

// サインインのページへの転送を受け、Apple でのサインインを終えて、その次の転送を返す
const signInOnPlugin = async (browser: PluginBrowser, signInPage: URL): Promise<Response> => {
  const toApple = await browser.submit("/plugin/sign-in", {
    oauth_query: signInPage.search.slice(1),
  });
  const fromApple = await browser.postFromApple({
    code: "apple-authorization-code",
    state: readRedirect(toApple).searchParams.get("state") ?? "",
  });
  return browser.get(readRedirect(fromApple).href);
};

const openConsentPage = async (browser: PluginBrowser, client: PluginClient): Promise<URL> => {
  const signInPage = readRedirect(await requestAuthorization(browser, client));
  return readRedirect(await signInOnPlugin(browser, signInPage));
};

const submitConsent = (
  browser: PluginBrowser,
  consentPage: URL,
  decision: "accept" | "deny",
): Promise<Response> =>
  browser.submit("/plugin/consent", { oauth_query: consentPage.search.slice(1), decision });

const requestToken = (fields: Record<string, string>, testEnv: Env = env) =>
  app.request(
    `${pluginOrigin}/plugin/auth/oauth2/token`,
    { method: "POST", body: new URLSearchParams(fields) },
    testEnv,
  );

const exchangeCode = (
  client: PluginClient,
  code: string,
  extraFields: Record<string, string> = {},
) =>
  requestToken({
    grant_type: "authorization_code",
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    code,
    code_verifier: codeVerifier,
    resource: `${pluginOrigin}/plugin/mcp`,
    ...extraFields,
  });

const refreshTokens = (
  client: PluginClient,
  refreshToken: string,
  extraFields: Record<string, string> = {},
) =>
  requestToken({
    grant_type: "refresh_token",
    client_id: client.clientId,
    refresh_token: refreshToken,
    resource: `${pluginOrigin}/plugin/mcp`,
    ...extraFields,
  });

const readTokens = async (response: Response) =>
  z.object({ access_token: z.string(), refresh_token: z.string() }).parse(await response.json());

const connectPlugin = async (
  client: PluginClient,
  browser: PluginBrowser = createPluginBrowser(),
) => {
  const consented = await submitConsent(browser, await openConsentPage(browser, client), "accept");
  const code = readRedirect(consented).searchParams.get("code") ?? "";
  return readTokens(await exchangeCode(client, code));
};

const callPluginMcp = (
  accessToken: string | undefined,
  method: string,
  params: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) =>
  app.request(
    `${pluginOrigin}/plugin/mcp`,
    {
      method: "POST",
      headers: {
        ...(accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` }),
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    },
    env,
  );

const readMcpResult = async (response: Response): Promise<unknown> => {
  const body = await response.text();
  const data = body.split("\n").find((line) => line.startsWith("data: "));
  return z
    .object({ result: z.unknown() })
    .parse(JSON.parse(data === undefined ? body : data.slice("data: ".length))).result;
};

const toolResultSchema = z.object({
  isError: z.boolean().optional(),
  structuredContent: z.unknown().optional(),
  content: z.tuple([z.object({ type: z.literal("text"), text: z.string() })]),
});

const callPluginTool = async (
  accessToken: string,
  name: string,
  toolArguments: Record<string, unknown> = {},
) => {
  const { isError, structuredContent, content } = toolResultSchema.parse(
    await readMcpResult(
      await callPluginMcp(accessToken, "tools/call", { name, arguments: toolArguments }),
    ),
  );
  return { isError: isError ?? false, structuredContent, text: content[0].text };
};

const computeCodeChallenge = async (verifier: string): Promise<string> =>
  base64url.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))),
  );

// つなぐ相手（Claude など）と、利用者のブラウザがすること
export const pluginConnectionFlow = {
  requestAuthorization,
  readRedirect,
  signInOnPlugin,
  openConsentPage,
  submitConsent,
  requestToken,
  exchangeCode,
  refreshTokens,
  readTokens,
  connectPlugin,
  callPluginMcp,
  callPluginTool,
  readMcpResult,
};
