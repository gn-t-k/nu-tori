import { requireMcpAuth } from "@better-auth/mcp";
import { createResourceServerChallenge } from "@better-auth/oauth-provider";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { setUser } from "@sentry/cloudflare";
import { APIError } from "better-auth/api";
import type { Context } from "hono";
import { z } from "zod";
import { createPluginAuthentication } from "../../auth/plugin/create-plugin-authentication";
import { hasPluginConsent } from "../../auth/plugin/has-plugin-consent";
import { pluginPaths } from "../../auth/plugin/plugin-paths";
import { pluginScopes } from "../../auth/plugin/plugin-scopes";
import { resolvePublicOrigin } from "../../auth/plugin/resolve-public-origin";
import { createPluginMcpServer } from "../../plugin/create-plugin-mcp-server";

export const servePluginMcp = (
  c: Context<{ Bindings: Env; Variables: { accountId: string } }>,
): Promise<Response> => {
  const resource = `${resolvePublicOrigin(c.req.url)}${pluginPaths.mcp}`;
  return requireMcpAuth(
    createPluginAuthentication(c.env, c.req.url),
    async (request, claims) => {
      const {
        sub: accountId,
        azp: clientId,
        iat: issuedAtSeconds,
      } = accessTokenClaimsSchema.parse(claims);
      if (!(await hasPluginConsent(c.env.DB, { accountId, clientId, issuedAtSeconds }))) {
        return respondInvalidToken(resource, request);
      }
      const { success } = await c.env.ACCOUNT_RATE_LIMITER.limit({ key: accountId });
      if (!success) {
        return c.body(null, 429);
      }
      c.set("accountId", accountId);
      if (request.method === "POST") {
        setUser({ id: accountId });
      }
      return createMcpHandler(() => createPluginMcpServer(accountId, clientId, c.env)).fetch(
        request,
      );
    },
    { resource, requiredScopes: [pluginScopes.records] },
  )(c.req.raw);
};

const accessTokenClaimsSchema = z.object({ sub: z.string(), azp: z.string(), iat: z.number() });

const respondInvalidToken = (resource: string, request: Request): Response => {
  const challenge = createResourceServerChallenge(
    new APIError("UNAUTHORIZED", { error: "invalid_token", message: "token revoked" }),
    resource,
    { challengeScopes: [pluginScopes.records], request },
  );
  return new Response(null, { status: 401, headers: new Headers(challenge?.headers) });
};
