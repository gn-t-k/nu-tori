import { toAppStoreSubscriptionKey } from "./app-store-subscription-key";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { AppStoreSubscriptionTransaction } from "./read-app-store-subscription-transaction";
import type { SubscriptionTransactionStore } from "./subscription-transaction-store";

// 同じ取引に同じ取り消しの時刻の取り消しがあれば足さない（#647 の「判定の決まり」）
export const writeAppStoreTransaction = (
  store: Pick<
    SubscriptionTransactionStore,
    | "findAppStoreSubscriptionId"
    | "insertAppStoreSubscription"
    | "findTransactionIdByAppStoreTransactionId"
    | "insertAppStoreTransaction"
    | "hasRevocationAt"
    | "insertRevocation"
  >,
  subscriptionReceiptId: RecordId,
  transaction: AppStoreSubscriptionTransaction,
): {
  subscriptionId: RecordId;
  subscriptionTransactionId: RecordId;
  wroteTransaction: boolean;
  wroteRevocation: boolean;
} => {
  const key = toAppStoreSubscriptionKey(transaction);
  const subscriptionId =
    store.findAppStoreSubscriptionId(key) ??
    (() => {
      const id = generateRecordId();
      store.insertAppStoreSubscription({ id, ...key });
      return id;
    })();
  const writtenTransactionId = store.findTransactionIdByAppStoreTransactionId(
    transaction.appStoreTransactionId,
  );
  const subscriptionTransactionId =
    writtenTransactionId ??
    (() => {
      const id = generateRecordId();
      store.insertAppStoreTransaction({
        id,
        subscriptionId,
        subscriptionReceiptId,
        transactionReason: transaction.transactionReason,
        purchasedAt: transaction.purchasedAt,
        expiresAt: transaction.expiresAt,
        appStoreTransactionId: transaction.appStoreTransactionId,
        appStoreProductId: transaction.appStoreProductId,
      });
      return id;
    })();
  const { revokedAt } = transaction;
  const isNewRevocation =
    revokedAt !== undefined && !store.hasRevocationAt(subscriptionTransactionId, revokedAt);
  if (isNewRevocation) {
    store.insertRevocation({
      id: generateRecordId(),
      subscriptionTransactionId,
      subscriptionReceiptId,
      revokedAt,
    });
  }
  return {
    subscriptionId,
    subscriptionTransactionId,
    wroteTransaction: writtenTransactionId === undefined,
    wroteRevocation: isNewRevocation,
  };
};
