import { and, eq, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { pluginAuthenticationTables } from "./plugin-authentication-tables";

const { oauthConsent } = pluginAuthenticationTables;

// アクセストークンは、許しを取り消しても期限までは署名が通る。つなぎ直したあとに前のトークンが通らないよう、今の同意より前に出たものは断る。出た時刻は秒に切り捨ててあるので、同じ秒のうちの同意は前とみなす
// 同意の行は、利用者の行と一緒に消える（ON DELETE CASCADE）ので、同意が残っていれば利用者も残っている
export const hasPluginConsent = async (
  d1: D1Database,
  {
    accountId,
    clientId,
    issuedAtSeconds,
  }: { accountId: string; clientId: string; issuedAtSeconds: number },
): Promise<boolean> => {
  const [consent] = await drizzle(d1)
    .select({ id: oauthConsent.id })
    .from(oauthConsent)
    .where(
      and(
        eq(oauthConsent.userId, accountId),
        eq(oauthConsent.clientId, clientId),
        lt(oauthConsent.createdAt, new Date((issuedAtSeconds + 1) * 1000)),
      ),
    )
    .limit(1);
  return consent !== undefined;
};
