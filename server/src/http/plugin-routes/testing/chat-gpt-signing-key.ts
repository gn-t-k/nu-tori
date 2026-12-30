import { exportJWK, generateKeyPair } from "jose";

// 認可サーバーは相手の公開鍵をモジュールごとに覚えるので、テストのあいだ同じ鍵を使う
export const chatGptSigningKey = generateKeyPair("RS256", { extractable: true }).then(
  async ({ privateKey, publicKey }) => ({
    privateKey,
    publicJwk: {
      ...(await exportJWK(publicKey)),
      kid: "test-chatgpt-key",
      alg: "RS256",
      use: "sig",
    },
  }),
);
