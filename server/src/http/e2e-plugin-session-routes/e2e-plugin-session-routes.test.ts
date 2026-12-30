import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId } from "../../domain/record-id";
import { app } from "../app";
import { createPluginBrowser, pluginOrigin } from "../plugin-routes/testing/create-plugin-browser";
import { pluginClientDocuments } from "../plugin-routes/testing/plugin-client-documents";
import { pluginConnectionFlow } from "../plugin-routes/testing/plugin-connection-flow";
import { mockPluginExternalEndpointsOk } from "../plugin-routes/testing/plugin-external-endpoints.mock";

const { readRedirect, requestAuthorization, submitConsent } = pluginConnectionFlow;

const secret = "e2e-sign-in-secret-0123456789abcdef0123456789";

const claude = {
  clientId: pluginClientDocuments.claude.client_id,
  redirectUri: "https://claude.ai/api/mcp/auth_callback",
};

describe("確かめのための、プラグインのサインインの口", () => {
  let developmentEnv: Env;
  let sessionToken: string;
  beforeEach(async () => {
    mockPluginExternalEndpointsOk(generateRecordId());
    developmentEnv = { ...env, SENTRY_ENVIRONMENT: "development", E2E_SIGN_IN_SECRET: secret };
    const signedIn = await app.request(
      `${pluginOrigin}/v1/e2e/sessions`,
      { method: "POST", headers: { "x-e2e-sign-in-secret": secret } },
      developmentEnv,
    );
    ({ sessionToken } = await signedIn.json<{ sessionToken: string }>());
  });

  describe("開発用の環境で、正しい秘密の値とセッションを送ったとき", () => {
    test("サインインを終えたブラウザとして、同意まで進めること", async () => {
      const browser = createPluginBrowser();
      browser.storeCookies(await signInOnPluginForE2e(developmentEnv, sessionToken, secret));
      const consentPage = readRedirect(await requestAuthorization(browser, claude));
      const redirect = readRedirect(await submitConsent(browser, consentPage, "accept"));
      expect({
        consentPath: consentPage.pathname,
        host: redirect.host,
        hasCode: redirect.searchParams.has("code"),
      }).toEqual({ consentPath: "/plugin/consent", host: "claude.ai", hasCode: true });
    });
  });

  describe("違う秘密の値を送ったとき", () => {
    test("401 を返すこと", async () => {
      const response = await signInOnPluginForE2e(developmentEnv, sessionToken, `${secret}x`);
      expect(response.status).toBe(401);
    });
  });

  describe("セッションが正しくないとき", () => {
    test("401 を返すこと", async () => {
      const response = await signInOnPluginForE2e(developmentEnv, "wrong", secret);
      expect(response.status).toBe(401);
    });
  });

  describe("本番の環境で、秘密の値が置かれてしまったとき", () => {
    test("口が無いのと同じ 404 を返すこと", async () => {
      const response = await signInOnPluginForE2e(
        { ...developmentEnv, SENTRY_ENVIRONMENT: "production" },
        sessionToken,
        secret,
      );
      expect(response.status).toBe(404);
    });
  });
});

const signInOnPluginForE2e = (testEnv: Env, sessionToken: string, sentSecret: string) =>
  app.request(
    `${pluginOrigin}/v1/e2e/plugin-sessions`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${sessionToken}`, "x-e2e-sign-in-secret": sentSecret },
    },
    testEnv,
  );
