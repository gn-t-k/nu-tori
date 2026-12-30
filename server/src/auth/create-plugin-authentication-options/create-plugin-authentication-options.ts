import { cimd } from "@better-auth/cimd";
import { mcp } from "@better-auth/mcp";
import { captureException } from "@sentry/cloudflare";
import type { BetterAuthOptions } from "better-auth";
import { isAPIError } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { generateRecordId } from "../../domain/record-id";
import { createAppleClientSecret } from "../create-apple-client-secret";
import { createPlaceholderUser } from "../create-placeholder-user";
import {
  fetchClientMetadataResource,
  isAllowedClientMetadataUrl,
} from "../fetch-client-metadata-resource";
import { pluginPaths } from "../plugin-paths";
import { pluginScopes } from "../plugin-scopes";
import { resolvePublicOrigin } from "../resolve-public-origin";

// つなぐ相手のメタデータのキャッシュと取得の回数の上限は、この値の中にある。要求ごとに作る Better Auth の外に置き、アイソレートの中で持ち回る。Better Auth のほうを持ち回らないのは、作っている途中の要求が打ち切られると、終わらない初期化をほかの要求が待ち続けるため
const clientMetadataDocuments = cimd({
  fetchClientMetadataResource,
  isMetadataDocumentUrlAllowed: isAllowedClientMetadataUrl,
  metadataProfile: "mcp-2026-07-28",
});

export const createPluginAuthenticationOptions = (env: Env, requestUrl: string) => {
  const origin = resolvePublicOrigin(requestUrl);
  return {
    baseURL: origin,
    basePath: pluginPaths.auth,
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    // Apple は form_post で戻すので、戻りの要求の Origin が Apple になる
    trustedOrigins: ["https://appleid.apple.com"],
    socialProviders: {
      apple: async () => ({
        clientId: env.APPLE_SERVICES_ID,
        clientSecret: await createAppleClientSecret(env, env.APPLE_SERVICES_ID),
        disableDefaultScope: true,
        mapProfileToUser: createPlaceholderUser,
      }),
    },
    session: {
      // アプリのセッションと表を分け、Web のセッションが /v1 で通る道を無くす
      modelName: "pluginSession",
      expiresIn: 60 * 30,
      disableSessionRefresh: true,
    },
    databaseHooks: {
      account: {
        create: { before: async (account) => ({ data: { ...account, ...noAppleTokens } }) },
        update: { before: async (account) => ({ data: { ...account, ...noAppleTokens } }) },
      },
      session: {
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
    // 既定の上限は IP ごとで、利用者みんなの要求を少ない IP から送る Claude と ChatGPT を止めてしまう
    rateLimit: { enabled: false },
    onAPIError: {
      errorURL: `${origin}${pluginPaths.error}`,
      onError: (error) => {
        if (!isAPIError(error) || error.statusCode >= 500) {
          captureException(error);
        }
      },
    },
    logger: {
      // 引数には state などが、文には URL が入ることがある
      log: (level, message) => {
        console.log({ level, message: message.replaceAll(/\?\S*/gu, "") });
      },
    },
    advanced: {
      cookiePrefix: "nu-tori-plugin",
      defaultCookieAttributes: { path: "/plugin" },
      database: { generateId: () => generateRecordId(), validateSchema: false },
    },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        loginPage: pluginPaths.signIn,
        consentPage: pluginPaths.consent,
        resource: `${origin}${pluginPaths.mcp}`,
        scopes: Object.values(pluginScopes),
        grantTypes: ["authorization_code", "refresh_token"],
        resourceSeedScope: "process",
        // 秘密の値を持つ相手は登録しない。ChatGPT は両方が並ぶとき private_key_jwt を選ぶ
        advertisedMetadata: {
          token_endpoint_auth_methods_supported: ["none", "private_key_jwt"],
        },
      }),
      clientMetadataDocuments,
    ],
  } satisfies BetterAuthOptions;
};

const noAppleTokens = {
  accessToken: null,
  refreshToken: null,
  idToken: null,
  accessTokenExpiresAt: null,
  refreshTokenExpiresAt: null,
};
