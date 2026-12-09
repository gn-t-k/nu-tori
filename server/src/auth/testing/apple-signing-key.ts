import { exportJWK, generateKeyPair } from "jose";

export const appleSigningKey = generateKeyPair("RS256", { extractable: true }).then(
  async ({ privateKey, publicKey }) => ({
    privateKey,
    publicJwk: { ...(await exportJWK(publicKey)), kid: "test-apple-key", alg: "RS256", use: "sig" },
  }),
);
