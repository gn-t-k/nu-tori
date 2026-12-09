import { CompactSign } from "jose";

export type TestSigner = { x5c: string[]; signingKey: CryptoKey };

export const signAppStoreJws = (chain: TestSigner, payload: object): Promise<string> =>
  new CompactSign(new TextEncoder().encode(JSON.stringify(payload)))
    .setProtectedHeader({ alg: "ES256", x5c: chain.x5c })
    .sign(chain.signingKey);
