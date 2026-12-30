import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { pluginAuthenticationTables } from "./plugin-authentication-tables";

const { oauthConsent } = pluginAuthenticationTables;

// 同意の行は、利用者の行と一緒に消える（ON DELETE CASCADE）ので、同意が残っていれば利用者も残っている
export const hasPluginConsent = async (
  d1: D1Database,
  { accountId, clientId }: { accountId: string; clientId: string },
): Promise<boolean> => {
  const [consent] = await drizzle(d1)
    .select({ id: oauthConsent.id })
    .from(oauthConsent)
    .where(and(eq(oauthConsent.userId, accountId), eq(oauthConsent.clientId, clientId)))
    .limit(1);
  return consent !== undefined;
};
