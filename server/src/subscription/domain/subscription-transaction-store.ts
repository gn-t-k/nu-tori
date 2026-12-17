import type { RecordId } from "../../domain/record-id";
import type { AppStoreSubscriptionKey } from "./app-store-subscription-key";
import type {
  SubscriptionTransactionReason,
  SubscriptionTransactionReportTrigger,
} from "./subscription-transaction-fact";

export type SubscriptionTransactionStore = {
  hasReceipt: (id: RecordId) => boolean;
  insertReceipt: (receipt: { id: RecordId; receivedAt: Date }) => void;
  findAppStoreSubscriptionId: (key: AppStoreSubscriptionKey) => RecordId | undefined;
  insertAppStoreSubscription: (subscription: { id: RecordId } & AppStoreSubscriptionKey) => void;
  findTransactionIdByAppStoreTransactionId: (appStoreTransactionId: string) => RecordId | undefined;
  insertAppStoreTransaction: (transaction: {
    id: RecordId;
    subscriptionId: RecordId;
    subscriptionReceiptId: RecordId;
    transactionReason: SubscriptionTransactionReason;
    purchasedAt: Date;
    expiresAt: Date;
    appStoreTransactionId: string;
    appStoreProductId: string;
  }) => void;
  hasRevocationAt: (subscriptionTransactionId: RecordId, revokedAt: Date) => boolean;
  insertRevocation: (revocation: {
    id: RecordId;
    subscriptionTransactionId: RecordId;
    subscriptionReceiptId: RecordId;
    revokedAt: Date;
  }) => void;
  findUnreversedRevocationIds: (subscriptionTransactionId: RecordId) => RecordId[];
  insertRevocationReversal: (reversal: {
    subscriptionTransactionRevocationId: RecordId;
    subscriptionReceiptId: RecordId;
    reversedAt: Date;
  }) => void;
  insertBillingFailure: (failure: {
    id: RecordId;
    subscriptionTransactionId: RecordId;
    subscriptionReceiptId: RecordId;
    failedAt: Date;
    gracePeriodExpiresAt: Date | undefined;
  }) => void;
  hasNotificationReceipt: (notificationUuid: string) => boolean;
  insertNotificationReceipt: (receipt: {
    subscriptionReceiptId: RecordId;
    subscriptionId: RecordId;
    notificationUuid: string;
    notificationType: string;
    notificationSubtype: string | undefined;
  }) => void;
  insertTransactionReportReceipt: (receipt: {
    subscriptionReceiptId: RecordId;
    subscriptionTransactionId: RecordId;
    reportTrigger: SubscriptionTransactionReportTrigger;
  }) => void;
};
