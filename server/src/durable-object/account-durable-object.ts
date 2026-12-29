import { drizzle } from "drizzle-orm/durable-sqlite";
import { captureException, instrumentDurableObjectWithSentry, setUser } from "@sentry/cloudflare";
import { DurableObject } from "cloudflare:workers";
import { selectSendableUsageEvents } from "../account-settings/domain/select-sendable-usage-events";
import { createAccountSettingsStore } from "../account-settings/durable-object/create-account-settings-store";
import { accountRequests } from "../account/domain/account-requests";
import type {
  AccountRequestLog,
  AccountResponse,
  LoggedAccountResponse,
} from "../account/domain/account-response";
import { computeNextAlarmAt } from "../domain/compute-next-alarm-at";
import type { RecordId } from "../domain/record-id";
import type { RecordKindStores } from "../domain/record-kind-stores";
import type { SyncClientState } from "../domain/sync-client-state";
import type { SyncWrite } from "../domain/sync-write";
import { createEstimationProvider } from "../estimation/durable-object/create-estimation-provider";
import { createShopItemSearch } from "../estimation/durable-object/create-shop-item-search";
import { createMealPhotoArchive } from "../meal/durable-object/create-meal-photo-archive";
import { createMealFeedbackProvider } from "../meal-feedback/durable-object/create-meal-feedback-provider";
import { createReplyWatchers } from "../reply/domain/create-reply-watchers";
import { createConversationProvider } from "../reply/durable-object/create-conversation-provider";
import { createReplyStream } from "../reply/durable-object/create-reply-stream";
import { createSentryOptions } from "../observability/create-sentry-options";
import { readSubscriptionAccount } from "../subscription/d1/read-subscription-account";
import { createSubscriptionTransactionStore } from "../subscription/durable-object/create-subscription-transaction-store";
import { createTermsAgreementStore } from "../terms-agreement/durable-object/create-terms-agreement-store";
import { sendUsageEvents } from "../observability/send-usage-events";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { createFirstSignInStore } from "./create-first-sign-in-store";
import { createRecordChangeWriter } from "./create-record-change-writer";
import { createRecordKindStores } from "./create-record-kind-stores";
import { createLedgerStore } from "./create-ledger-store";
import { durableObjectMigrations } from "./durable-object-migrations";

export const AccountDurableObject = instrumentDurableObjectWithSentry(
  createSentryOptions,
  class extends DurableObject<Env> {
    private readonly replyWatchers = createReplyWatchers();
    private readonly pendingUsageEventSends = new Set<Promise<void>>();

    constructor(ctx: DurableObjectState, env: Env) {
      super(ctx, env);
      applyDurableObjectMigrations(ctx.storage, durableObjectMigrations);
    }

    async recordFirstSignIn(
      signIn: Parameters<typeof accountRequests.recordFirstSignIn>[1],
    ): Promise<void> {
      const accountId = this.identifyAccount();
      return this.respondRearmingAlarm(
        accountId,
        await this.createRecordKindStores(accountId),
        accountRequests.recordFirstSignIn(
          {
            firstSignIn: createFirstSignInStore(drizzle(this.ctx.storage)),
            termsAgreement: createTermsAgreementStore(drizzle(this.ctx.storage)),
            writeRecordChanges: createRecordChangeWriter(this.ctx.storage),
          },
          signIn,
        ),
      );
    }

    async pushSyncWrites(request: {
      clientState: SyncClientState;
      writes: SyncWrite[];
      isFinalBatch: boolean;
    }) {
      const accountId = this.identifyAccount();
      const stores = await this.createSyncStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.pushSyncWrites(stores, request, new Date()),
      );
    }

    async pullSyncChanges(request: { clientState: SyncClientState; afterSequence: number }) {
      const accountId = this.identifyAccount();
      const stores = await this.createSyncStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.pullSyncChanges(stores, request, new Date()),
      );
    }

    async receiveMealPhoto(request: { photoId: RecordId; photo: ArrayBuffer }) {
      const accountId = this.identifyAccount();
      const records = await this.createRecordKindStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        records,
        await accountRequests.receiveMealPhoto(
          {
            writeRecordChanges: createRecordChangeWriter(this.ctx.storage),
            records,
            mealPhotoArchive: createMealPhotoArchive(this.env.PHOTOS, accountId),
          },
          request,
          new Date(),
        ),
      );
    }

    async readMealPhoto(photoId: RecordId): Promise<ArrayBuffer | undefined> {
      const accountId = this.identifyAccount();
      const records = await this.createRecordKindStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        records,
        await accountRequests.readMealPhoto(
          {
            records,
            mealPhotoArchive: createMealPhotoArchive(this.env.PHOTOS, accountId),
          },
          photoId,
        ),
      );
    }

    async findLastEstimationAttemptConclusionOfMeal(mealId: RecordId) {
      const accountId = this.identifyAccount();
      const records = await this.createRecordKindStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        records,
        accountRequests.findLastEstimationAttemptConclusionOfMeal({ records }, mealId),
      );
    }

    async watchReply(sentTextId: RecordId): Promise<ReadableStream<Uint8Array> | undefined> {
      const accountId = this.identifyAccount();
      const records = await this.createRecordKindStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        records,
        accountRequests.watchReply(
          {
            openReplyStream: (id) => createReplyStream(this.replyWatchers, records, id),
          },
          sentTextId,
        ),
      );
    }

    async previewGoalSetup(
      request: Parameters<typeof accountRequests.previewGoalSetup>[1],
      now: Date,
    ) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.previewGoalSetup(stores, request, now),
      );
    }

    async proposeGoals(request: Parameters<typeof accountRequests.proposeGoals>[1], now: Date) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.proposeGoals(stores, request, now),
      );
    }

    async assessCustomTargetWeight(
      request: Parameters<typeof accountRequests.assessCustomTargetWeight>[1],
      now: Date,
    ) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.assessCustomTargetWeight(stores, request, now),
      );
    }

    async decideGoal(request: Parameters<typeof accountRequests.decideGoal>[1], now: Date) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondWithRequestLog(
        accountId,
        stores.records,
        accountRequests.decideGoal(stores, request, now),
      );
    }

    async findTermsAgreementRequirement() {
      const accountId = this.identifyAccount();
      return this.respondRearmingAlarm(
        accountId,
        await this.createRecordKindStores(accountId),
        accountRequests.findTermsAgreementRequirement({
          termsAgreement: createTermsAgreementStore(drizzle(this.ctx.storage)),
        }),
      );
    }

    async agreeToTerms(request: Parameters<typeof accountRequests.agreeToTerms>[1]) {
      const accountId = this.identifyAccount();
      return this.respondRearmingAlarm(
        accountId,
        await this.createRecordKindStores(accountId),
        accountRequests.agreeToTerms(
          { termsAgreement: createTermsAgreementStore(drizzle(this.ctx.storage)) },
          request,
          new Date(),
        ),
      );
    }

    async reportSubscriptionTransaction(
      report: Parameters<typeof accountRequests.reportSubscriptionTransaction>[1],
    ) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        stores.records,
        accountRequests.reportSubscriptionTransaction(
          {
            ...stores,
            subscriptionTransaction: createSubscriptionTransactionStore(drizzle(this.ctx.storage)),
          },
          report,
          new Date(),
        ),
      );
    }

    async receiveAppStoreServerNotification(
      notification: Parameters<typeof accountRequests.receiveAppStoreServerNotification>[1],
    ) {
      const accountId = this.identifyAccount();
      const stores = await this.createRecordStores(accountId);
      return this.respondRearmingAlarm(
        accountId,
        stores.records,
        accountRequests.receiveAppStoreServerNotification(
          {
            ...stores,
            subscriptionTransaction: createSubscriptionTransactionStore(drizzle(this.ctx.storage)),
          },
          notification,
          new Date(),
        ),
      );
    }

    async deleteRecords(): Promise<void> {
      this.identifyAccount();
      await accountRequests.deleteRecords({
        eraseRecords: async () => {
          await this.ctx.storage.deleteAlarm();
          await this.ctx.storage.deleteAll();
        },
      });
      // アカウントの削除はこのあとに PostHog に人の削除を頼むので、それより前に届くよう送りかけの出来事を送り終えてから返す
      await Promise.all(this.pendingUsageEventSends);
    }

    override async alarm(): Promise<void> {
      const accountId = this.identifyAccount();
      const startedAt = Date.now();
      const response = await accountRequests.runAlarm({
        writeRecordChanges: createRecordChangeWriter(this.ctx.storage),
        records: await this.createRecordKindStores(accountId),
        mealPhotoArchive: createMealPhotoArchive(this.env.PHOTOS, accountId),
        estimationProvider: createEstimationProvider(this.env, accountId),
        searchShopItem: createShopItemSearch(this.env.EATING_OUT),
        conversationProvider: createConversationProvider(this.env, accountId),
        mealFeedbackProvider: createMealFeedbackProvider(this.env, accountId),
        replyWatchers: this.replyWatchers,
        armAlarmAt: (alarmAt) => this.ctx.storage.setAlarm(alarmAt),
      });
      // 要求のあとと違い、Cloudflare のアラームのやり直しに任せた仕事の時刻を除いた、口が出した時刻に張る
      const ran = await this.armAlarmAndSendUsageEvents(accountId, response, async () => {
        if (response.result.nextAlarmAt !== undefined) {
          await this.ctx.storage.setAlarm(response.result.nextAlarmAt);
        }
      });
      for (const providerError of ran.providerErrors) {
        captureException(providerError);
      }
      console.log({
        accountId,
        route: "alarm",
        error: ran.error instanceof Error ? ran.error.name : undefined,
        failedStage:
          ran.error instanceof Error && "stage" in ran.error ? ran.error.stage : undefined,
        classifications: ran.classifications,
        estimationAttempts: ran.attempts,
        replyAttempts: ran.replyAttempts,
        mealFeedbacks: ran.mealFeedbacks,
        durationMs: Date.now() - startedAt,
      });
      // Sentry に届け、Cloudflare のアラームのやり直しに任せる
      if (ran.error !== undefined) {
        throw ran.error;
      }
    }

    // アカウント ID は引数で受けず名前から得る。引いた名前と違う ID を渡すと、記録はこの人の DB に、写真はほかの人の置き場に読み書きされうる（#1077）
    private identifyAccount(): string {
      const accountId = this.ctx.id.name;
      if (accountId === undefined) {
        throw new Error("アカウント ID が読めない（名前で得ていない Durable Object）");
      }
      setUser({ id: accountId });
      return accountId;
    }

    private async createSyncStores(accountId: string) {
      return {
        ledger: createLedgerStore(this.ctx.storage),
        ...(await this.createRecordStores(accountId)),
      };
    }

    private async createRecordStores(accountId: string) {
      return {
        writeRecordChanges: createRecordChangeWriter(this.ctx.storage),
        records: await this.createRecordKindStores(accountId),
      };
    }

    private async createRecordKindStores(accountId: string) {
      return createRecordKindStores(
        this.ctx.storage,
        await readSubscriptionAccount(this.env, accountId),
      );
    }

    private async respondWithRequestLog<Result>(
      accountId: string,
      records: RecordKindStores,
      response: LoggedAccountResponse<Result>,
    ): Promise<{ result: Result; requestLog: AccountRequestLog }> {
      return {
        result: await this.respondRearmingAlarm(accountId, records, response),
        requestLog: response.requestLog,
      };
    }

    // 要求ごとに張るかを選ぶと時刻を動かす記録を書いた要求で張り忘れるので、どの要求のあとも張り直す（#778）
    private respondRearmingAlarm<Result>(
      accountId: string,
      records: RecordKindStores,
      response: AccountResponse<Result>,
    ): Promise<Result> {
      return this.armAlarmAndSendUsageEvents(accountId, response, async () => {
        const nextAlarmAt = computeNextAlarmAt(records, new Date());
        if (nextAlarmAt === undefined) {
          await this.ctx.storage.deleteAlarm();
        } else {
          await this.ctx.storage.setAlarm(nextAlarmAt);
        }
      });
    }

    private async armAlarmAndSendUsageEvents<Result>(
      accountId: string,
      { result, usageEvents }: AccountResponse<Result>,
      armAlarm: () => Promise<void>,
    ): Promise<Result> {
      const sendableUsageEvents = selectSendableUsageEvents(
        createAccountSettingsStore(drizzle(this.ctx.storage)),
        usageEvents,
      );
      await armAlarm();
      const sending = sendUsageEvents(this.env, accountId, sendableUsageEvents).finally(() => {
        this.pendingUsageEventSends.delete(sending);
      });
      this.pendingUsageEventSends.add(sending);
      this.ctx.waitUntil(sending);
      return result;
    }
  },
);

export type AccountDurableObject = InstanceType<typeof AccountDurableObject>;
