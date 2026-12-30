import { env } from "cloudflare:workers";
import { vi } from "vitest";
import { signAppleIdToken } from "../../../auth/testing";
import { appleSigningKey } from "../../../auth/testing/apple-signing-key";
import { chatGptSigningKey } from "./chat-gpt-signing-key";
import { pluginClientDocuments } from "./plugin-client-documents";

// Apple のトークンの口と、つなぐ相手が公開しているメタデータと鍵
export const mockPluginExternalEndpointsOk = (appleUserId: string) => {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === "https://appleid.apple.com/auth/token") {
      return Response.json({
        access_token: "apple-access-token",
        refresh_token: "apple-refresh-token",
        token_type: "Bearer",
        expires_in: 3600,
        id_token: await signAppleIdToken({ appleUserId, audience: env.APPLE_SERVICES_ID }),
      });
    }
    if (url === "https://appleid.apple.com/auth/keys") {
      const { publicJwk } = await appleSigningKey;
      return Response.json({ keys: [publicJwk] });
    }
    if (url === pluginClientDocuments.chatGpt.jwks_uri) {
      const { publicJwk } = await chatGptSigningKey;
      return Response.json({ keys: [publicJwk] });
    }
    const document = Object.values(pluginClientDocuments).find(
      ({ client_id }) => client_id === url,
    );
    if (document !== undefined) {
      return Response.json(document);
    }
    throw new Error(`テストで外に出る呼び出し: ${url}`);
  });
};
