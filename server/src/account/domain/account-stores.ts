import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { FirstSignInStore } from "../../domain/record-first-sign-in";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordType } from "../../domain/record-type";
import type { LedgerStore } from "../../domain/sync-ledger/ledger-store";
import type { EstimationProvider } from "../../estimation/domain/estimation-provider";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import type { ConversationProvider } from "../../reply/domain/conversation-provider";
import type { ReplyWatchers } from "../../reply/domain/create-reply-watchers";
import type { SubscriptionTransactionStore } from "../../subscription/domain/subscription-transaction-store";
import type { TermsAgreementStore } from "../../terms-agreement/domain/terms-agreement-store";

export type AccountStores = {
  ledger: LedgerStore<RecordType>;
  records: RecordKindStores;
  writeRecordChanges: RecordChangeWriter;
  firstSignIn: FirstSignInStore;
  termsAgreement: TermsAgreementStore;
  subscriptionTransaction: SubscriptionTransactionStore;
  mealPhotoArchive: MealPhotoArchive;
  estimationProvider: EstimationProvider;
  conversationProvider: ConversationProvider;
  replyWatchers: ReplyWatchers;
  openReplyStream: (sentTextId: RecordId) => ReadableStream<Uint8Array> | undefined;
  armAlarmAt: (alarmAt: Date) => Promise<void>;
  eraseRecords: () => Promise<void>;
};
