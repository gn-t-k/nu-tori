import { setTag } from "@sentry/cloudflare";
import { createMiddleware } from "hono/factory";
import { routePath } from "hono/route";
import { match, P } from "ts-pattern";
import type { AccountRequestLog } from "../account/domain/account-response";

export type RequestLogVariables = { requestLog?: AccountRequestLog };

export type AppStoreNotificationLogVariables = {
  appStoreNotification?:
    | { signature: "unverified"; result: "rejected" }
    | {
        signature: "verified";
        notificationType: string;
        notificationSubtype: string | undefined;
        result: "written" | "duplicate" | "unrouted" | "awaiting_revocation" | "rejected";
      };
};

// 購入者のトークンは、あったかだけを出し、値は出さない（#1025）
export type SubscriptionTransactionLogVariables = {
  subscriptionTransaction?: { hasAppAccountToken: boolean };
};

// 失敗した段は、例外の stage の欄に持たせる（Durable Object の RPC を越えても独自の欄は届く）。
export const observeRequest = createMiddleware<{
  Bindings: Env;
  Variables: { accountId?: string; unsupportedAppBuild?: number } & RequestLogVariables &
    AppStoreNotificationLogVariables &
    SubscriptionTransactionLogVariables;
}>(async (c, next) => {
  // oxlint-disable-next-line nu-tori/no-random-uuid -- ログを結ぶ ID で、DB にも API にも出さない
  const requestId = c.req.header("cf-ray") ?? crypto.randomUUID();
  setTag("requestId", requestId);
  const startedAt = Date.now();
  await next();
  const appStoreNotification = c.get("appStoreNotification");
  const notificationKind = match(appStoreNotification)
    .with({ signature: "verified" }, ({ notificationType, notificationSubtype }) => ({
      notificationType,
      notificationSubtype,
    }))
    .with({ signature: "unverified" }, P.nullish, () => ({
      notificationType: undefined,
      notificationSubtype: undefined,
    }))
    .exhaustive();
  console.log({
    requestId,
    accountId: c.get("accountId"),
    route: `${c.req.method} ${routePath(c, -1)}`,
    status: c.res.status,
    appBuild: c.get("unsupportedAppBuild"),
    error: c.error?.name,
    failedStage: c.error !== undefined && "stage" in c.error ? c.error.stage : undefined,
    reviewedWeekCount: c.get("requestLog")?.reviewedWeekCount,
    notificationType: notificationKind.notificationType,
    notificationSubtype: notificationKind.notificationSubtype,
    notificationResult: appStoreNotification?.result,
    hasAppAccountToken: c.get("subscriptionTransaction")?.hasAppAccountToken,
    durationMs: Date.now() - startedAt,
  });
});
