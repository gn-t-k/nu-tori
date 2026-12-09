import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeSubscriptionStatus } from "./compute-subscription-status";

// サブスクリプションの状態の変更を帳簿に足すのは、ここだけにする（#881）
export const catchUpSubscriptionStatusChange = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "subscriptionStatus">,
  now: Date,
): void => {
  const store = stores.subscriptionStatus;
  const facts = store.findFacts();
  if (facts === undefined) {
    return;
  }
  const status = JSON.stringify(computeSubscriptionStatus(facts));
  if (store.findLedgeredStatus() === status) {
    return;
  }
  writeRecordChanges(({ addChange }) => {
    store.insertLedgeredStatus({ status, ledgeredAt: now });
    addChange({ recordType: "subscription_status", recordId: facts.firstSignInId });
  });
};
