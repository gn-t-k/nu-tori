import type { RecordId } from "../../domain/record-id";
import type { SubscriptionTransactionFact } from "../../subscription/domain/subscription-transaction-fact";

export type SubscriptionStatusStore = {
  findFacts: () => SubscriptionStatusFacts | undefined;
  findLedgeredStatus: () => string | undefined;
  insertLedgeredStatus: (ledgered: { status: string; ledgeredAt: Date }) => void;
};

export type SubscriptionStatusFacts = {
  firstSignInId: RecordId;
  startedOn: string;
  billingStartedOn: string;
  isTestUser: boolean;
  isExcludedByEarlierAccount: boolean;
  transactions: SubscriptionTransactionFact[];
};
