import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { EstimationTarget } from "../../estimation/domain/estimation-target";
import { resumeHeldEstimations } from "../../estimation/domain/resume-held-estimations";
import { createWrittenFactUsageEvents } from "./create-written-fact-usage-events";
import type { AppStoreSubscriptionTransaction } from "./read-app-store-subscription-transaction";
import type { SubscriptionTransactionStore } from "./subscription-transaction-store";
import { writeAppStoreTransaction } from "./write-app-store-transaction";

export const writeReceivedSubscriptionFacts = (
  stores: {
    subscriptionTransaction: SubscriptionTransactionStore;
    records: Pick<
      RecordKindStores,
      "estimationSchedule" | "latestTimeZone" | "meal" | "subscriptionStatus" | "firstSignIn"
    >;
  },
  { estimation }: Pick<RecordChangeWrites, "estimation">,
  received: {
    receiptId: RecordId;
    transaction: AppStoreSubscriptionTransaction;
    now: Date;
  },
  writeSourceFacts: (written: {
    subscriptionId: RecordId;
    subscriptionTransactionId: RecordId;
  }) => boolean,
): { resumedTargets: EstimationTarget[]; usageEvents: UsageEvent[] } => {
  const { subscriptionTransaction: store, records } = stores;
  const { receiptId, transaction, now } = received;
  store.insertReceipt({ id: receiptId, receivedAt: now });
  const { subscriptionId, subscriptionTransactionId, wroteTransaction, wroteRevocation } =
    writeAppStoreTransaction(store, receiptId, transaction);
  const wroteSourceFact = writeSourceFacts({ subscriptionId, subscriptionTransactionId });
  if (!wroteTransaction && !wroteRevocation && !wroteSourceFact) {
    return { resumedTargets: [], usageEvents: [] };
  }
  return {
    resumedTargets: resumeHeldEstimations(records, estimation, now),
    usageEvents: createWrittenFactUsageEvents(
      records,
      transaction,
      { wroteTransaction, wroteRevocation },
      now,
    ),
  };
};
