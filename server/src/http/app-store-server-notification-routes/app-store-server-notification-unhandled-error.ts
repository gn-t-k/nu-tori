import { ErrorFactory } from "@praha/error-factory";
import type { SubscriptionTransactionRejectedError } from "../../subscription/domain/read-app-store-subscription-transaction";

// 署名つきの本文・購入者のトークン・Apple の sub を持たせず、cause も付けない（#647 の「観測」）
export class AppStoreServerNotificationUnhandledError extends ErrorFactory({
  name: "AppStoreServerNotificationUnhandledError",
  message: "App Store のサーバー通知を扱えなかった",
  fields: ErrorFactory.fields<{
    reason: "unverified" | "unrouted" | SubscriptionTransactionRejectedError["reason"];
    notificationType: string | undefined;
    notificationSubtype: string | undefined;
  }>(),
}) {}
