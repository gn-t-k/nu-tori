import { env } from "cloudflare:workers";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createPluginAuthentication } from "../../auth/plugin/create-plugin-authentication";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockRevokeAppleRefreshTokenOk } from "../../auth/revoke-apple-refresh-token/revoke-apple-refresh-token.mock";
import { signAppleServerNotification } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import wranglerConfig from "../../../wrangler.jsonc?raw";
import { app } from "../app";
import { pullSyncChanges, type PullResult } from "../sync-routes/testing/pull-sync-changes";
import { readTermsAgreements } from "../terms-agreement-routes/testing/read-terms-agreements";
import { mockAccountRateLimiterError, signInTestAccount } from "../testing";
import {
  createPluginBrowser,
  type PluginBrowser,
  pluginOrigin,
} from "./testing/create-plugin-browser";
import { pluginClientDocuments } from "./testing/plugin-client-documents";
import { pluginConnectionFlow } from "./testing/plugin-connection-flow";
import { mockPluginExternalEndpointsOk } from "./testing/plugin-external-endpoints.mock";
import { signChatGptAssertion } from "./testing/sign-chat-gpt-assertion";

const {
  callPluginMcp,
  connectPlugin,
  exchangeCode,
  openConsentPage,
  readMcpResult,
  readRedirect,
  readTokens,
  refreshTokens,
  requestAuthorization,
  signInOnPlugin,
  submitConsent,
} = pluginConnectionFlow;

const claude = {
  clientId: pluginClientDocuments.claude.client_id,
  redirectUri: "https://claude.ai/api/mcp/auth_callback",
};
const claudeCode = {
  clientId: pluginClientDocuments.claudeCode.client_id,
  redirectUri: "http://localhost:51234/callback",
};
const chatGpt = {
  clientId: pluginClientDocuments.chatGpt.client_id,
  redirectUri: "https://chatgpt.com/connector_platform_oauth_redirect",
};

describe("つなぐ相手が入口を見つける", () => {
  test("許しの無い要求を、公開の情報の場所を添えて 401 で断ること", async () => {
    const response = await callPluginMcp(undefined, "tools/list");
    expect({
      status: response.status,
      challenge: response.headers.get("www-authenticate"),
    }).toEqual({
      status: 401,
      challenge: `Bearer resource_metadata="${pluginOrigin}/.well-known/oauth-protected-resource/plugin/mcp", scope="records"`,
    });
  });

  test("守るものと認可サーバーを、相手が見に来る2つの場所で答えること", async () => {
    const documents = await readDocuments([
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/plugin/mcp",
    ]);
    const expected = expect.objectContaining({
      resource: `${pluginOrigin}/plugin/mcp`,
      authorization_servers: [`${pluginOrigin}/plugin/auth`],
    });
    expect(documents).toEqual([expected, expected]);
  });

  test("認可サーバーの情報を、相手が見に来る2つの場所で同じく答えること", async () => {
    const [metadata, sameMetadata] = await readDocuments([
      "/.well-known/oauth-authorization-server/plugin/auth",
      "/plugin/auth/.well-known/oauth-authorization-server",
    ]);
    expect(sameMetadata).toEqual(metadata);
    expect(metadata).toMatchObject({
      issuer: `${pluginOrigin}/plugin/auth`,
      authorization_endpoint: `${pluginOrigin}/plugin/auth/oauth2/authorize`,
      token_endpoint: `${pluginOrigin}/plugin/auth/oauth2/token`,
      client_id_metadata_document_supported: true,
      token_endpoint_auth_methods_supported: ["none", "private_key_jwt"],
      code_challenge_methods_supported: ["S256"],
      authorization_response_iss_parameter_supported: true,
      grant_types_supported: ["authorization_code", "refresh_token"],
      scopes_supported: ["records", "offline_access"],
    });
    expect(metadata).not.toHaveProperty("registration_endpoint");
  });

  test("公開の鍵を答え、秘密の部分を載せないこと", async () => {
    const { keys } = await (
      await requestPlugin("/plugin/auth/jwks")
    ).json<{ keys: Record<string, unknown>[] }>();
    expect(keys[0]).toMatchObject({ kty: "OKP" });
    expect(keys[0]).not.toHaveProperty("d");
  });
});

describe("Better Auth の経路のうち、要らないもの", () => {
  test("どれも 404 を返すこと", async () => {
    const statuses = await readStatuses([
      "POST /plugin/auth/oauth2/register",
      "POST /plugin/auth/oauth2/consent",
      "POST /plugin/auth/oauth2/introspect",
      "POST /plugin/auth/oauth2/create-client",
      "GET /plugin/auth/oauth2/get-clients",
      "GET /plugin/auth/oauth2/get-consents",
      "GET /plugin/auth/oauth2/public-client",
      "GET /plugin/auth/oauth2/userinfo",
      "GET /plugin/auth/get-session",
      "GET /plugin/auth/list-sessions",
      "POST /plugin/auth/sign-in/social",
      "POST /plugin/auth/sign-up/email",
      "GET /plugin/auth/token",
      "POST /plugin/auth/delete-user",
      "GET /plugin/auth/callback/google",
    ]);
    expect(new Set(statuses)).toEqual(new Set([404]));
  });
});

describe("プラグインを出さない環境（SERVES_PLUGIN が true でない）", () => {
  test("どの経路も 404 を返すこと", async () => {
    const statuses = await readStatuses(
      [
        "GET /.well-known/oauth-protected-resource",
        "GET /.well-known/oauth-protected-resource/plugin/mcp",
        "GET /.well-known/oauth-authorization-server/plugin/auth",
        "GET /plugin/auth/.well-known/oauth-authorization-server",
        "GET /plugin/auth/jwks",
        "GET /plugin/auth/oauth2/authorize",
        "POST /plugin/auth/oauth2/token",
        "POST /plugin/auth/oauth2/revoke",
        "GET /plugin/auth/callback/apple",
        "POST /plugin/auth/callback/apple",
        "GET /plugin/sign-in",
        "POST /plugin/sign-in",
        "GET /plugin/consent",
        "POST /plugin/consent",
        "GET /plugin/error",
        "POST /plugin/mcp",
      ],
      { ...env, SERVES_PLUGIN: "false" },
    );
    expect(new Set(statuses)).toEqual(new Set([404]));
  });

  test("本番の設定で、出さないこと", () => {
    const productionPart = wranglerConfig.slice(wranglerConfig.indexOf('"env"'));
    expect(productionPart).toContain('"SERVES_PLUGIN": "false"');
  });
});

describe("authorize の要求を受ける", () => {
  let browser: PluginBrowser;
  let fetchSpy: ReturnType<typeof mockPluginExternalEndpointsOk>;
  beforeEach(() => {
    fetchSpy = mockPluginExternalEndpointsOk(generateRecordId());
    browser = createPluginBrowser();
  });

  test("サインインのページへ進めること", async () => {
    const response = await requestAuthorization(browser, claude);
    expect({ status: response.status, path: readRedirect(response).pathname }).toEqual({
      status: 302,
      path: "/plugin/sign-in",
    });
  });

  test("許していないホストのメタデータは、取りに行かずに断ること", async () => {
    const response = await requestAuthorization(browser, {
      clientId: "https://example.com/client.json",
      redirectUri: "https://example.com/callback",
    });
    expect({ status: response.status, body: await response.json() }).toEqual({
      status: 400,
      body: expect.objectContaining({ error: "invalid_client" }),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("公開されていない redirect_uri には、転送せずに断ること", async () => {
    const response = await requestAuthorization(browser, claude, {
      redirect_uri: "https://claude.ai/other",
    });
    expect(readRedirect(response).href).toMatch(
      new RegExp(`^${pluginOrigin}/plugin/error\\?`, "u"),
    );
  });

  test("PKCE の無い要求を、サインインへ進めずに断ること", async () => {
    const response = await requestAuthorization(browser, claude, {
      code_challenge: undefined,
      code_challenge_method: undefined,
    });
    expect(readRejection(response)).toEqual({ error: "invalid_request", code: null });
  });

  test("PKCE が plain の要求を、サインインへ進めずに断ること", async () => {
    const response = await requestAuthorization(browser, claude, {
      code_challenge_method: "plain",
    });
    expect(readRejection(response)).toEqual({ error: "invalid_request", code: null });
  });

  test("別の resource の要求を、サインインへ進めずに断ること", async () => {
    const response = await requestAuthorization(browser, claude, {
      resource: "https://example.com/mcp",
    });
    expect(readRejection(response)).toEqual({ error: "invalid_target", code: null });
  });

  test("知らない scope の要求を、サインインへ進めずに断ること", async () => {
    const response = await requestAuthorization(browser, claude, { scope: "records admin" });
    expect(readRejection(response)).toEqual({ error: "invalid_scope", code: null });
  });
});

describe("サインインと同意のページ", () => {
  let browser: PluginBrowser;
  beforeEach(() => {
    mockPluginExternalEndpointsOk(generateRecordId());
    browser = createPluginBrowser();
  });

  test("同意のページで、相手の名前と ID、戻る先、許すこと、規約を見せること", async () => {
    const page = await (await browser.get((await openConsentPage(browser, claude)).href)).text();
    expect(page).toContain("nu-tori は確かめていません");
    expect(page).toContain("<dd>Claude</dd>");
    expect(page).toContain(`<dd>${claude.clientId}</dd>`);
    expect(page).toContain("<strong>claude.ai</strong>");
    expect(page).toContain("食事と体重の記録を読む");
    expect(page).toContain("食事と体重の記録を書く");
    expect(page).toContain("https://nu-tori.app/terms");
    expect(page).toContain("https://nu-tori.app/privacy");
  });

  test("戻る先がこの端末のとき、そう知らせること", async () => {
    const page = await (
      await browser.get((await openConsentPage(browser, claudeCode)).href)
    ).text();
    expect(page).toContain("この端末で動いているアプリ");
  });

  test("外の読み込みと、ほかのサイトの枠への埋め込みを止めること", async () => {
    const signInPage = readRedirect(await requestAuthorization(browser, claude));
    const { headers } = await browser.get(signInPage.href);
    expect(headers.get("content-security-policy")).toMatch(
      /^default-src 'none'; style-src 'nonce-[^']+'; base-uri 'none'; frame-ancestors 'none'$/u,
    );
    expect(headers.get("cache-control")).toBe("no-store");
  });

  test("書き換えられた問い合わせを受け付けないこと", async () => {
    const consentPage = await openConsentPage(browser, claude);
    consentPage.searchParams.set("redirect_uri", "https://example.com/");
    const opened = await browser.get(consentPage.href);
    const submitted = await submitConsent(browser, consentPage, "accept");
    expect([opened.status, submitted.status]).toEqual([400, 400]);
  });

  test("サインインしていないブラウザの同意を受け付けないこと", async () => {
    const consentPage = await openConsentPage(browser, claude);
    const other = createPluginBrowser();
    const opened = await other.get(consentPage.href);
    const submitted = await submitConsent(other, consentPage, "accept");
    expect([opened.status, submitted.status]).toEqual([400, 400]);
  });

  test("ほかのサイトから送られた同意を受け付けないこと", async () => {
    const consentPage = await openConsentPage(browser, claude);
    const response = await requestPlugin("/plugin/consent", {
      method: "POST",
      headers: { origin: "https://example.com" },
      body: new URLSearchParams({
        oauth_query: consentPage.search.slice(1),
        decision: "accept",
      }),
    });
    expect(response.status).toBe(403);
  });

  test("つながないを選んだとき、相手に断ったことを返し、使い始めにしないこと", async () => {
    const consentPage = await openConsentPage(browser, claude);
    const redirect = readRedirect(await submitConsent(browser, consentPage, "deny"));
    expect({
      host: redirect.host,
      error: redirect.searchParams.get("error"),
      code: redirect.searchParams.get("code"),
    }).toEqual({ host: "claude.ai", error: "access_denied", code: null });
  });
});

describe("Claude につなぐ", () => {
  let appleUserId: string;
  let tokens: Awaited<ReturnType<typeof connectPlugin>>;
  let consoleSpy: ReturnType<typeof spyConsole>;
  beforeEach(async () => {
    appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    mockExchangeAppleAuthorizationCodeOk();
    mockRevokeAppleRefreshTokenOk();
    consoleSpy = spyConsole();
    tokens = await connectPlugin(claude);
  });

  test("initialize と tools/list に答えること", async () => {
    const initialized = await callPluginMcp(tokens.access_token, "initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "test", version: "1" },
    });
    expect(await readMcpResult(initialized)).toMatchObject({ serverInfo: { name: "nu-tori" } });
    const listed = await callPluginMcp(tokens.access_token, "tools/list");
    expect(await readMcpResult(listed)).toMatchObject({
      tools: [
        { name: "get_today" },
        { name: "find_foods" },
        { name: "record_meal" },
        { name: "delete_meal" },
        { name: "show_weight_input" },
        { name: "record_weight" },
        { name: "propose_goals" },
        { name: "decide_goal" },
      ],
    });
  });

  test("更新したトークンでも通ること", async () => {
    const refreshed = await readTokens(await refreshTokens(claude, tokens.refresh_token));
    const response = await callPluginMcp(refreshed.access_token, "tools/list");
    expect(response.status).toBe(200);
  });

  test("アプリの API では、このトークンを受け付けないこと", async () => {
    const response = await pullSyncChanges(tokens.access_token);
    expect(response.status).toBe(401);
  });

  test("Apple のトークンを残さないこと", async () => {
    expect(await readAppleTokenColumns(appleUserId)).toEqual({
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
    });
  });

  test("もう一度つなぐと、同意を聞き直さずに戻し、Apple のトークンも残さないこと", async () => {
    const browser = createPluginBrowser();
    const signInPage = readRedirect(await requestAuthorization(browser, claude));
    const redirect = readRedirect(await signInOnPlugin(browser, signInPage));
    expect({ host: redirect.host, hasCode: redirect.searchParams.has("code") }).toEqual({
      host: "claude.ai",
      hasCode: true,
    });
    expect(await readAppleTokenColumns(appleUserId)).toMatchObject({
      accessToken: null,
      refreshToken: null,
      idToken: null,
    });
  });

  test("署名の秘密の鍵を、暗号化して置くこと", async () => {
    const { results } = await env.DB.prepare('SELECT "privateKey" FROM jwks').all<{
      privateKey: string;
    }>();
    expect(results.map(({ privateKey }) => /^"[0-9a-f]+"$/u.test(privateKey))).toEqual([true]);
  });

  test("ログに、認可コード、state、トークン、問い合わせの文字列を出さないこと", async () => {
    await callPluginMcp(tokens.access_token, "tools/list");
    const logged = JSON.stringify(consoleSpy.flatMap((spy) => spy.mock.calls));
    expect(logged).toContain("GET /plugin/auth/oauth2/authorize");
    for (const secret of [
      "client-state",
      "apple-authorization-code",
      "code_challenge",
      "oauth_query",
      tokens.access_token,
      tokens.refresh_token,
    ]) {
      expect(logged).not.toContain(secret);
    }
  });

  describe("同じ Apple ID でアプリにサインインしたとき", () => {
    let signedIn: Awaited<ReturnType<typeof signInTestAccount>>;
    beforeEach(async () => {
      signedIn = await signInTestAccount(appleUserId);
      const browser = createPluginBrowser();
      await signInOnPlugin(browser, readRedirect(await requestAuthorization(browser, claude)));
    });

    test("認可コードが、アカウントの行として残っていること", async () => {
      expect(await countAuthorizationRows(signedIn.accountId)).toMatchObject({ codes: 1 });
    });

    test("同じアカウントになり、規約への同意が残っていること", async () => {
      expect(readAccountId(tokens.access_token)).toBe(signedIn.accountId);
      expect(await readTermsAgreements(signedIn.accountId)).toEqual([
        expect.objectContaining({ terms_version: "1" }),
      ]);
    });

    test("アカウントを消したあと、許しの行を残さず、アクセストークンも更新も断ること", async () => {
      await app.request(
        "/v1/account",
        { method: "DELETE", headers: { authorization: `Bearer ${signedIn.sessionToken}` } },
        env,
      );
      const called = await callPluginMcp(tokens.access_token, "tools/list");
      const refreshed = await refreshTokens(claude, tokens.refresh_token);
      expect({
        called: called.status,
        challenge: called.headers.get("www-authenticate"),
        refreshed: refreshed.status,
        rows: await countAuthorizationRows(signedIn.accountId),
      }).toEqual({
        called: 401,
        challenge: expect.stringContaining(
          `resource_metadata="${pluginOrigin}/.well-known/oauth-protected-resource/plugin/mcp"`,
        ),
        refreshed: 400,
        rows: { consents: 0, refreshTokens: 0, accessTokens: 0, sessions: 0, codes: 0 },
      });
    });

    test("Apple への同意の取り消しの知らせのあと、許しの行を残さず、断ること", async () => {
      await app.request(
        "/v1/apple-server-notifications",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            payload: await signAppleServerNotification({ appleUserId, type: "consent-revoked" }),
          }),
        },
        env,
      );
      const called = await callPluginMcp(tokens.access_token, "tools/list");
      expect({
        called: called.status,
        rows: await countAuthorizationRows(signedIn.accountId),
      }).toEqual({
        called: 401,
        rows: { consents: 0, refreshTokens: 0, accessTokens: 0, sessions: 0, codes: 0 },
      });
    });
  });

  describe("アカウントの要求の回数の上限を超えたとき", () => {
    beforeEach(() => {
      mockAccountRateLimiterError();
    });

    test("429 を返すこと", async () => {
      const response = await callPluginMcp(tokens.access_token, "tools/list");
      expect(response.status).toBe(429);
    });
  });

  describe("この認可サーバーが署名した、値の違うトークンのとき", () => {
    let accountId: string;
    beforeEach(() => {
      accountId = readAccountId(tokens.access_token);
    });

    test("正しい値なら、通すこと", async () => {
      const accessToken = await signAccessToken(accountId, {});
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(200);
    });

    test("別の aud なら、401 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, { aud: "https://example.com/mcp" });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(401);
    });

    test("別の iss なら、401 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, { iss: "https://example.com" });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(401);
    });

    test("期限が切れていれば、401 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, { exp: 1 });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(401);
    });

    test("scope が足りなければ、403 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, { scope: "offline_access" });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(403);
    });

    test("許していない相手のものなら、401 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, {
        azp: chatGpt.clientId,
        client_id: chatGpt.clientId,
      });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(401);
    });

    test("許していないアカウントのものなら、401 を返すこと", async () => {
      const accessToken = await signAccessToken(accountId, { sub: "other-account" });
      expect((await callPluginMcp(accessToken, "tools/list")).status).toBe(401);
    });
  });
});

describe("Claude Code と ChatGPT につなぐ", () => {
  beforeEach(() => {
    mockPluginExternalEndpointsOk(generateRecordId());
  });

  test("Claude Code が、開いたポートの違うこの端末の戻る先でつながること", async () => {
    const tokens = await connectPlugin(claudeCode);
    expect((await callPluginMcp(tokens.access_token, "tools/list")).status).toBe(200);
  });

  test("ChatGPT が、署名つきの要求でトークンを受け取り、更新できること", async () => {
    const browser = createPluginBrowser();
    const consentPage = await openConsentPage(browser, chatGpt);
    const code =
      readRedirect(await submitConsent(browser, consentPage, "accept")).searchParams.get("code") ??
      "";
    const tokens = await readTokens(
      await exchangeCode(chatGpt, code, await signChatGptAssertion()),
    );
    const refreshed = await readTokens(
      await refreshTokens(chatGpt, tokens.refresh_token, await signChatGptAssertion()),
    );
    expect((await callPluginMcp(refreshed.access_token, "tools/list")).status).toBe(200);
  });
});

describe("認可コードを引き換える", () => {
  let code: string;
  beforeEach(async () => {
    mockPluginExternalEndpointsOk(generateRecordId());
    const browser = createPluginBrowser();
    const consentPage = await openConsentPage(browser, claude);
    code =
      readRedirect(await submitConsent(browser, consentPage, "accept")).searchParams.get("code") ??
      "";
  });

  test("PKCE の検証の値が違えば断ること", async () => {
    const response = await exchangeCode(claude, code, { code_verifier: "x".repeat(50) });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  test("redirect_uri が違えば断ること", async () => {
    const response = await exchangeCode(claude, code, { redirect_uri: "https://claude.ai/other" });
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  test("2回目は断ること", async () => {
    const first = await exchangeCode(claude, code);
    const second = await exchangeCode(claude, code);
    expect({ first: first.status, isSecondRejected: second.status >= 400 }).toEqual({
      first: 200,
      isSecondRejected: true,
    });
  });
});

describe("Apple への同意を取り消したあとに、つなぎ直す", () => {
  let before: Awaited<ReturnType<typeof connectPlugin>>;
  let after: typeof before;
  beforeEach(async () => {
    const appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-01T03:00:00.900Z") });
    before = await connectPlugin(claude);
    vi.setSystemTime(new Date("2026-10-01T03:01:00.900Z"));
    await app.request(
      "/v1/apple-server-notifications",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          payload: await signAppleServerNotification({ appleUserId, type: "consent-revoked" }),
        }),
      },
      env,
    );
    after = await connectPlugin(claude);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("取り消す前のアクセストークンを断り、同意と同じ秒に出たトークンは通すこと", async () => {
    expect([
      (await callPluginMcp(before.access_token, "tools/list")).status,
      (await callPluginMcp(after.access_token, "tools/list")).status,
    ]).toEqual([401, 200]);
  });
});

describe("もう使い始めているアカウントでつなぐ", () => {
  let signedIn: Awaited<ReturnType<typeof signInTestAccount>>;
  beforeEach(async () => {
    const appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    mockExchangeAppleAuthorizationCodeOk();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-01T03:00:00Z") });
    signedIn = await signInTestAccount(appleUserId, { timeZone: "Asia/Tokyo" });
    vi.setSystemTime(new Date("2026-10-05T03:00:00Z"));
    await connectPlugin(claude);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("使い始めた日を動かさないこと", async () => {
    const pulled = await (await pullSyncChanges(signedIn.sessionToken)).json<PullResult>();
    expect(pulled.startedOn).toBe("2026-10-01");
  });

  test("アプリのセッションを切らないこと", async () => {
    expect((await pullSyncChanges(signedIn.sessionToken)).status).toBe(200);
  });
});

describe("アプリを使わずに Claude から使い始める", () => {
  let signedIn: Awaited<ReturnType<typeof signInTestAccount>>;
  beforeEach(async () => {
    const appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    mockExchangeAppleAuthorizationCodeOk();
    // 日本では 10-02 の朝
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-10-01T22:00:00Z") });
    await connectPlugin(claude);
    vi.setSystemTime(new Date("2026-10-05T03:00:00Z"));
    signedIn = await signInTestAccount(appleUserId, { timeZone: "Asia/Tokyo" });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("つないだ日の日本の日付を、使い始めた日にすること", async () => {
    const pulled = await (await pullSyncChanges(signedIn.sessionToken)).json<PullResult>();
    expect(pulled.startedOn).toBe("2026-10-02");
  });
});

describe("プラグインの Web のセッション", () => {
  let sessionToken: string;
  beforeEach(async () => {
    const appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    const browser = createPluginBrowser();
    const signedIn = await signInOnPlugin(
      browser,
      readRedirect(await requestAuthorization(browser, claude)),
    );
    const cookie = signedIn.headers
      .getSetCookie()
      .find((value) => value.startsWith("__Secure-nu-tori-plugin.session_token="));
    sessionToken = decodeURIComponent((cookie ?? "").split(";")[0]?.split("=")[1] ?? "");
  });

  test("アプリの API では、署名を付けても外しても受け付けないこと", async () => {
    expect(sessionToken).not.toBe("");
    const signed = await pullSyncChanges(sessionToken);
    const bare = await pullSyncChanges(sessionToken.split(".")[0] ?? "");
    expect([signed.status, bare.status]).toEqual([401, 401]);
  });
});

const requestPlugin = (path: string, init: RequestInit = {}, testEnv: Env = env) =>
  app.request(`${pluginOrigin}${path}`, init, testEnv);

const spyConsole = () => [
  vi.spyOn(console, "log"),
  vi.spyOn(console, "warn"),
  vi.spyOn(console, "error"),
];

const readAccountId = (accessToken: string): string => decodeJwt(accessToken).sub ?? "";

const readDocuments = (paths: string[]) =>
  Promise.all(
    paths.map(async (path) => (await requestPlugin(path)).json<Record<string, unknown>>()),
  );

const readStatuses = (requests: string[], testEnv: Env = env) =>
  Promise.all(
    requests.map(async (request) => {
      const [method = "", path = ""] = request.split(" ");
      return (await requestPlugin(path, { method }, testEnv)).status;
    }),
  );

const readRejection = (response: Response) => {
  const { searchParams } = readRedirect(response);
  return { error: searchParams.get("error"), code: searchParams.get("code") };
};

const signAccessToken = async (accountId: string, claims: Record<string, unknown>) => {
  const { token } = await createPluginAuthentication(env, pluginOrigin).api.signJWT({
    body: {
      payload: {
        sub: accountId,
        aud: `${pluginOrigin}/plugin/mcp`,
        iss: `${pluginOrigin}/plugin/auth`,
        azp: claude.clientId,
        client_id: claude.clientId,
        scope: "records offline_access",
        iat: Math.floor(Date.now() / 1000),
        ...claims,
      },
    },
  });
  return token;
};

const readAppleTokenColumns = (appleUserId: string) =>
  env.DB.prepare(
    `SELECT "accessToken", "refreshToken", "idToken", "accessTokenExpiresAt", "refreshTokenExpiresAt"
     FROM account WHERE "providerId" = 'apple' AND "accountId" = ?`,
  )
    .bind(appleUserId)
    .first();

const countAuthorizationRows = (accountId: string) =>
  env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM "oauthConsent" WHERE "userId" = ?1) AS consents,
       (SELECT COUNT(*) FROM "oauthRefreshToken" WHERE "userId" = ?1) AS refreshTokens,
       (SELECT COUNT(*) FROM "oauthAccessToken" WHERE "userId" = ?1) AS accessTokens,
       (SELECT COUNT(*) FROM "pluginSession" WHERE "userId" = ?1) AS sessions,
       (SELECT COUNT(*) FROM verification WHERE value LIKE '%' || ?1 || '%') AS codes`,
  )
    .bind(accountId)
    .first();
