export const checkE2eAccess = async (
  env: Pick<Env, "SENTRY_ENVIRONMENT" | "E2E_SIGN_IN_SECRET">,
  sentSecret: string | undefined,
): Promise<"allowed" | "closed" | "unauthorized"> => {
  const minimumSecretLength = 32;
  const secret = env.E2E_SIGN_IN_SECRET;
  if (
    env.SENTRY_ENVIRONMENT !== "development" ||
    secret === undefined ||
    secret.length < minimumSecretLength
  ) {
    return "closed";
  }
  return (await isSameSecret(secret, sentSecret ?? "")) ? "allowed" : "unauthorized";
};

const isSameSecret = async (expected: string, sent: string): Promise<boolean> => {
  const [expectedDigest, sentDigest] = await Promise.all([sha256(expected), sha256(sent)]);
  return crypto.subtle.timingSafeEqual(expectedDigest, sentDigest);
};

const sha256 = (value: string): Promise<ArrayBuffer> =>
  crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
