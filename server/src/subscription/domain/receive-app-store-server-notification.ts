import { match, P } from "ts-pattern";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { AppStoreSubscriptionTransaction } from "./read-app-store-subscription-transaction";
import type { SubscriptionTransactionStore } from "./subscription-transaction-store";
import { writeReceivedSubscriptionFacts } from "./write-received-subscription-facts";

export type AppStoreServerNotificationReceipt = {
  notificationUuid: string;
  notificationType: string;
  notificationSubtype: string | undefined;
  signedAt: Date;
  transaction: AppStoreSubscriptionTransaction;
  gracePeriodExpiresAt: Date | undefined;
};

// awaiting_revocation: 取り消しの戻しが、戻す取り消しより先に届いた。何も書かず、Apple の送り直しに任せる
export type AppStoreServerNotificationResult = "written" | "duplicate" | "awaiting_revocation";

export const receiveAppStoreServerNotification = (
  writeRecordChanges: RecordChangeWriter,
  stores: {
    subscriptionTransaction: SubscriptionTransactionStore;
    records: Pick<
      RecordKindStores,
      "estimationSchedule" | "latestTimeZone" | "meal" | "subscriptionStatus" | "firstSignIn"
    >;
  },
  notification: AppStoreServerNotificationReceipt,
  now: Date,
): { result: AppStoreServerNotificationResult; usageEvents: UsageEvent[] } => {
  const { subscriptionTransaction: store } = stores;
  if (stores.records.subscriptionStatus.findFacts() === undefined) {
    throw new Error("最初のサインインの無いアカウントに App Store のサーバー通知が届いた");
  }
  return writeRecordChanges((writes) => {
    if (store.hasNotificationReceipt(notification.notificationUuid)) {
      return { result: "duplicate", usageEvents: [] };
    }
    const reversedRevocationIds = match(notification.notificationType)
      .with("REFUND_REVERSED", () => findUnreversedRevocationIds(store, notification.transaction))
      // oxlint-disable-next-line nu-tori/no-otherwise -- Apple の通知の種類は外から来る文字列で、扱わない種類も届く
      .otherwise(() => undefined);
    if (reversedRevocationIds?.length === 0) {
      return { result: "awaiting_revocation", usageEvents: [] };
    }
    const receiptId = generateRecordId();
    const { usageEvents } = writeReceivedSubscriptionFacts(
      stores,
      writes,
      { receiptId, transaction: notification.transaction, now },
      ({ subscriptionId, subscriptionTransactionId }) => {
        store.insertNotificationReceipt({
          subscriptionReceiptId: receiptId,
          subscriptionId,
          notificationUuid: notification.notificationUuid,
          notificationType: notification.notificationType,
          notificationSubtype: notification.notificationSubtype,
        });
        return (
          match(notification)
            .with({ notificationType: "DID_FAIL_TO_RENEW" }, ({ notificationSubtype }) => {
              // 運んだ取引は、更新に失敗した期間の前の期間の取引
              store.insertBillingFailure({
                id: generateRecordId(),
                subscriptionTransactionId,
                subscriptionReceiptId: receiptId,
                failedAt: notification.signedAt,
                gracePeriodExpiresAt: match(notificationSubtype)
                  .with("GRACE_PERIOD", () => notification.gracePeriodExpiresAt)
                  // oxlint-disable-next-line nu-tori/no-otherwise -- Apple の通知の副種類は外から来る文字列で、猶予期間のほかは期限を持たない
                  .otherwise(() => undefined),
              });
              return true;
            })
            .with({ notificationType: "REFUND_REVERSED" }, () => {
              for (const revocationId of reversedRevocationIds ?? []) {
                store.insertRevocationReversal({
                  subscriptionTransactionRevocationId: revocationId,
                  subscriptionReceiptId: receiptId,
                  reversedAt: notification.signedAt,
                });
              }
              return true;
            })
            // REFUND・REVOKE の取り消しは運んだ取引の revocationDate で書いた。EXPIRED などは受け取りだけ
            .with({ notificationType: P.string }, () => false)
            .exhaustive()
        );
      },
    );
    return { result: "written", usageEvents };
  });
};

const findUnreversedRevocationIds = (
  store: Pick<
    SubscriptionTransactionStore,
    "findTransactionIdByAppStoreTransactionId" | "findUnreversedRevocationIds"
  >,
  transaction: AppStoreSubscriptionTransaction,
): RecordId[] => {
  const subscriptionTransactionId = store.findTransactionIdByAppStoreTransactionId(
    transaction.appStoreTransactionId,
  );
  return subscriptionTransactionId === undefined
    ? []
    : store.findUnreversedRevocationIds(subscriptionTransactionId);
};
