import { ErrorFactory } from "@praha/error-factory";
import type { SubscriptionTransactionRejectedError } from "../../subscription/domain/read-app-store-subscription-transaction";

export class AppStoreServerNotificationUnhandledError extends ErrorFactory({
  name: "AppStoreServerNotificationUnhandledError",
  message: "App Store のサーバー通知を扱えなかった",
  fields: ErrorFactory.fields<{
    reason: "unverified" | "unrouted" | SubscriptionTransactionRejectedError["reason"];
    notificationType: string | undefined;
    notificationSubtype: string | undefined;
  }>(),
}) {}
