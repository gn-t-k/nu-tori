import { base64url } from "jose";
import { z } from "zod";
import { e2eRequestHeaders } from "../src/http/e2e-access";
import type { DeviceSession } from "./device-client";
import { runPluginTools } from "./run-plugin-tools";

// Claude Code が公開しているメタデータと、この端末へ戻る先。サーバーが本物の claude.ai へ取りに行く
const client = {
  clientId: "https://claude.ai/oauth/claude-code-client-metadata",
  redirectUri: "http://localhost:51234/callback",
};

// Claude がつなぐときの流れを、公開の情報を見つけるところから、道具で記録し、アカウントを消して断られるところまで通す。Apple のページだけを確かめの口で代える
export const runPluginConnection = async ({
  baseUrl,
  signInSecret,
  session,
  log,
}: {
  baseUrl: string;
  signInSecret: string;
  session: DeviceSession;
  log: (message: string) => void;
}): Promise<void> => {
  const callMcp = (accessToken: string | undefined, method: string, params = {}) =>
    fetch(`${baseUrl}/plugin/mcp`, {
      method: "POST",
      headers: {
        ...(accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` }),
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });

  const unauthorized = await callMcp(undefined, "tools/list");
  requireStatus(unauthorized, 401);
  const resourceMetadataUrl = /resource_metadata="([^"]+)"/u.exec(
    unauthorized.headers.get("www-authenticate") ?? "",
  )?.[1];
  requireSameOrigin(resourceMetadataUrl, baseUrl);
  const { resource, authorization_servers } = resourceMetadataSchema.parse(
    await readJson(await fetch(resourceMetadataUrl ?? "")),
  );
  log(`401 から ${resourceMetadataUrl} を見つけた（resource: ${resource}）`);

  const issuer = new URL(authorization_servers[0]);
  requireSameOrigin(issuer.href, baseUrl);
  const server = serverMetadataSchema.parse(
    await readJson(
      await fetch(`${issuer.origin}/.well-known/oauth-authorization-server${issuer.pathname}`),
    ),
  );
  log(`認可サーバーを見つけた（${server.issuer}）`);

  const pluginSession = await session.call("POST", "/v1/e2e/plugin-sessions", {
    headers: { [e2eRequestHeaders.signInSecret]: signInSecret },
  });
  requireStatus(pluginSession, 201);
  const cookie = pluginSession.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const codeVerifier = base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
  const authorizationUrl = new URL(server.authorization_endpoint);
  authorizationUrl.search = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    response_type: "code",
    scope: "records offline_access",
    state: "local-check",
    code_challenge: base64url.encode(
      new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(codeVerifier))),
    ),
    code_challenge_method: "S256",
    resource,
  }).toString();
  const browse = (url: URL, init: RequestInit = {}) =>
    fetch(url, {
      ...init,
      redirect: "manual",
      headers: { cookie, accept: "text/html", origin: issuer.origin },
    });
  const consentUrl = await readRedirect(await browse(authorizationUrl), issuer);
  requireStatus(await browse(consentUrl), 200);
  log(`同意のページが開いた（${consentUrl.origin}${consentUrl.pathname}）`);

  const returned = await readRedirect(
    await browse(new URL("/plugin/consent", issuer), {
      method: "POST",
      body: new URLSearchParams({
        oauth_query: consentUrl.search.slice(1),
        decision: "accept",
      }),
    }),
    issuer,
  );
  log(`同意して ${returned.origin}${returned.pathname} へ戻った`);

  const requestTokens = async (fields: Record<string, string>) =>
    tokensSchema.parse(
      await readJson(
        await fetch(server.token_endpoint, {
          method: "POST",
          body: new URLSearchParams({ client_id: client.clientId, resource, ...fields }),
        }),
      ),
    );
  const tokens = await requestTokens({
    grant_type: "authorization_code",
    code: returned.searchParams.get("code") ?? "",
    redirect_uri: client.redirectUri,
    code_verifier: codeVerifier,
  });
  const initialized = await callMcp(tokens.access_token, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "nu-tori-local-check", version: "1" },
  });
  requireStatus(initialized, 200);
  log(`initialize: ${await readEventData(initialized)}`);
  const refreshed = await requestTokens({
    grant_type: "refresh_token",
    refresh_token: tokens.refresh_token,
  });
  const listed = await callMcp(refreshed.access_token, "tools/list");
  requireStatus(listed, 200);
  const { tools } = listedToolsSchema.parse(JSON.parse(await readEventData(listed))).result;
  log(`更新したトークンで tools/list: ${tools.map(({ name }) => name).join("、")}`);

  await runPluginTools({
    callMcp: async (method, params) => {
      const response = await callMcp(refreshed.access_token, method, params);
      requireStatus(response, 200);
      return readEventData(response);
    },
    session,
    log,
  });

  await session.deleteAccount();
  requireStatus(await callMcp(refreshed.access_token, "tools/list"), 401);
  log("アカウントを消したあと、同じトークンが 401 になった");
};

const resourceMetadataSchema = z.object({
  resource: z.string(),
  authorization_servers: z.tuple([z.string()]),
});

const serverMetadataSchema = z.object({
  issuer: z.string(),
  authorization_endpoint: z.string(),
  token_endpoint: z.string(),
});

const listedToolsSchema = z.object({
  result: z.object({ tools: z.array(z.object({ name: z.string() })) }),
});

const tokensSchema = z.object({ access_token: z.string(), refresh_token: z.string() });

// 公開の情報が別の環境を指していたら、そちらへ要求を送らずに止める
const requireSameOrigin = (url: string | undefined, baseUrl: string): void => {
  if (url === undefined || new URL(url).origin !== new URL(baseUrl).origin) {
    throw new Error(`公開の情報が ${baseUrl} でなく ${url} を指している`);
  }
};

const requireStatus = (response: Response, status: number): void => {
  if (response.status !== status) {
    throw new Error(
      `${new URL(response.url).pathname} が ${status} でなく ${response.status} を返した`,
    );
  }
};

const readJson = (response: Response): Promise<unknown> => {
  requireStatus(response, 200);
  return response.json();
};

// Node の fetch は sec-fetch-mode: cors を付けるので、認可サーバーは転送せず、行き先を JSON で返す
const readRedirect = async (response: Response, base: URL): Promise<URL> => {
  const location =
    response.headers.get("location") ??
    z.object({ url: z.string() }).safeParse(await response.json().catch(() => undefined)).data?.url;
  if (location === undefined) {
    throw new Error(
      `${new URL(response.url).pathname} が行き先を返さず ${response.status} を返した`,
    );
  }
  return new URL(location, base);
};

const readEventData = async (response: Response): Promise<string> =>
  (await response.text())
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .join("")
    .slice("data: ".length);
