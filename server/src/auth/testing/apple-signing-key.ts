import { exportJWK, generateKeyPair } from "jose";

// jose の JWKS は Apple の公開鍵をモジュールごとに1つ覚えるので、テストのあいだ同じ鍵を使う
export const appleSigningKey = generateKeyPair("RS256", { extractable: true }).then(
  async ({ privateKey, publicKey }) => ({
    privateKey,
    publicJwk: { ...(await exportJWK(publicKey)), kid: "test-apple-key", alg: "RS256", use: "sig" },
  }),
);
