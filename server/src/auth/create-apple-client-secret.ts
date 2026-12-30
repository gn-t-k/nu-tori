import { importPKCS8, SignJWT } from "jose";
import type { AppleCredentials } from "./apple-credentials";

// clientId は、アプリなら App ID、Web のサインインなら Services ID
export const createAppleClientSecret = async (
  apple: Omit<AppleCredentials, "APPLE_BUNDLE_ID">,
  clientId: string,
): Promise<string> => {
  const privateKey = await importPKCS8(apple.APPLE_PRIVATE_KEY, "ES256");
  return new SignJWT()
    .setProtectedHeader({ alg: "ES256", kid: apple.APPLE_KEY_ID })
    .setIssuer(apple.APPLE_TEAM_ID)
    .setSubject(clientId)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
};
