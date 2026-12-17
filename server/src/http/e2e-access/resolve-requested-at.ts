import { checkE2eAccess } from "./check-e2e-access";
import { e2eRequestHeaders } from "./e2e-request-headers";

export const resolveRequestedAt = async (
  env: Pick<Env, "SENTRY_ENVIRONMENT" | "E2E_SIGN_IN_SECRET">,
  readHeader: (name: string) => string | undefined,
): Promise<Date> => {
  const now = new Date();
  const requestedAt = readHeader(e2eRequestHeaders.requestedAt);
  if (requestedAt === undefined) {
    return now;
  }
  const requestedTime = Date.parse(requestedAt);
  if (
    Number.isNaN(requestedTime) ||
    (await checkE2eAccess(env, readHeader(e2eRequestHeaders.signInSecret))) !== "allowed"
  ) {
    return now;
  }
  return new Date(requestedTime);
};
