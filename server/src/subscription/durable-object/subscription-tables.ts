import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { firstSignInTables } from "../../durable-object/first-sign-in-tables";
import {
  appStoreSubscriptionEnvironments,
  subscriptionTransactionReasons,
  subscriptionTransactionReportTriggers,
} from "../domain/subscription-transaction-fact";

const subscriptionReceipts = sqliteTable("subscription_receipts", {
  id: text("id").$type<RecordId>().primaryKey(),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
});

const subscriptions = sqliteTable("subscriptions", {
  id: text("id").$type<RecordId>().primaryKey(),
});

const appStoreSubscriptions = sqliteTable(
  "app_store_subscriptions",
  {
    subscriptionId: text("subscription_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => subscriptions.id),
    environment: text("environment", { enum: appStoreSubscriptionEnvironments }).notNull(),
    appStoreOriginalTransactionId: text("app_store_original_transaction_id").notNull(),
  },
  (table) => [
    uniqueIndex("app_store_subscriptions_environment").on(
      table.environment,
      table.appStoreOriginalTransactionId,
    ),
  ],
);

const subscriptionTransactions = sqliteTable("subscription_transactions", {
  id: text("id").$type<RecordId>().primaryKey(),
  subscriptionId: text("subscription_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptions.id),
  subscriptionReceiptId: text("subscription_receipt_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptionReceipts.id),
  transactionReason: text("transaction_reason", { enum: subscriptionTransactionReasons }).notNull(),
  purchasedAt: integer("purchased_at", { mode: "timestamp_ms" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

const appStoreSubscriptionTransactions = sqliteTable(
  "app_store_subscription_transactions",
  {
    subscriptionTransactionId: text("subscription_transaction_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => subscriptionTransactions.id),
    appStoreTransactionId: text("app_store_transaction_id").notNull(),
    appStoreProductId: text("app_store_product_id").notNull(),
  },
  (table) => [
    uniqueIndex("app_store_subscription_transactions_app_store_transaction_id").on(
      table.appStoreTransactionId,
    ),
  ],
);

const subscriptionTransactionRevocations = sqliteTable("subscription_transaction_revocations", {
  id: text("id").$type<RecordId>().primaryKey(),
  subscriptionTransactionId: text("subscription_transaction_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptionTransactions.id),
  subscriptionReceiptId: text("subscription_receipt_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptionReceipts.id),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" }).notNull(),
});

const subscriptionTransactionRevocationReversals = sqliteTable(
  "subscription_transaction_revocation_reversals",
  {
    subscriptionTransactionRevocationId: text("subscription_transaction_revocation_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => subscriptionTransactionRevocations.id),
    subscriptionReceiptId: text("subscription_receipt_id")
      .$type<RecordId>()
      .notNull()
      .references(() => subscriptionReceipts.id),
    reversedAt: integer("reversed_at", { mode: "timestamp_ms" }).notNull(),
  },
);

const subscriptionBillingFailures = sqliteTable("subscription_billing_failures", {
  id: text("id").$type<RecordId>().primaryKey(),
  subscriptionTransactionId: text("subscription_transaction_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptionTransactions.id),
  subscriptionReceiptId: text("subscription_receipt_id")
    .$type<RecordId>()
    .notNull()
    .references(() => subscriptionReceipts.id),
  failedAt: integer("failed_at", { mode: "timestamp_ms" }).notNull(),
});

const subscriptionGracePeriods = sqliteTable("subscription_grace_periods", {
  subscriptionBillingFailureId: text("subscription_billing_failure_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => subscriptionBillingFailures.id),
  gracePeriodExpiresAt: integer("grace_period_expires_at", { mode: "timestamp_ms" }).notNull(),
});

// 通知の種類は Apple が足していくので、区分の一覧で縛らない
const appStoreNotificationReceipts = sqliteTable(
  "app_store_notification_receipts",
  {
    subscriptionReceiptId: text("subscription_receipt_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => subscriptionReceipts.id),
    subscriptionId: text("subscription_id")
      .$type<RecordId>()
      .notNull()
      .references(() => appStoreSubscriptions.subscriptionId),
    notificationUuid: text("notification_uuid").notNull(),
    notificationType: text("notification_type").notNull(),
    // subtype の無い通知があるので、この表でだけ NULL を許す
    notificationSubtype: text("notification_subtype"),
  },
  (table) => [
    uniqueIndex("app_store_notification_receipts_notification_uuid").on(table.notificationUuid),
  ],
);

const subscriptionTransactionReportReceipts = sqliteTable(
  "subscription_transaction_report_receipts",
  {
    subscriptionReceiptId: text("subscription_receipt_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => subscriptionReceipts.id),
    subscriptionTransactionId: text("subscription_transaction_id")
      .$type<RecordId>()
      .notNull()
      .references(() => appStoreSubscriptionTransactions.subscriptionTransactionId),
    reportTrigger: text("report_trigger", {
      enum: subscriptionTransactionReportTriggers,
    }).notNull(),
  },
);

const freeTrialExclusions = sqliteTable("free_trial_exclusions", {
  firstSignInId: text("first_sign_in_id")
    .primaryKey()
    .references(() => firstSignInTables.firstSignIns.id),
});

// 課金の表はどれも書き足すだけ（#647）
export const subscriptionTables = {
  subscriptionReceipts,
  subscriptions,
  appStoreSubscriptions,
  subscriptionTransactions,
  appStoreSubscriptionTransactions,
  subscriptionTransactionRevocations,
  subscriptionTransactionRevocationReversals,
  subscriptionBillingFailures,
  subscriptionGracePeriods,
  appStoreNotificationReceipts,
  subscriptionTransactionReportReceipts,
  freeTrialExclusions,
};
