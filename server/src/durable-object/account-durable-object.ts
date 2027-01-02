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
import type { AccountStores } from "../account/domain/account-stores";
import { computeNextAlarmAt } from "../domain/compute-next-alarm-at";
import type { RecordId } from "../domain/record-id";
import type { SyncClientState } from "../domain/sync-client-state";
import { createEstimationProvider } from "../estimation/durable-object/create-estimation-provider";
import { createShopItemSearch } from "../estimation/durable-object/create-shop-item-search";
import { createMealPhotoArchive } from "../meal/durable-object/create-meal-photo-archive";
import { createMealFeedbackProvider } from "../meal-feedback/durable-object/create-meal-feedback-provider";
import { createReplyWatchers } from "../reply/domain/create-reply-watchers";
import { createShopMenuList } from "../reply/durable-object/create-shop-menu-list";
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
      return this.answer((stores) => accountRequests.recordFirstSignIn(stores, signIn));
    }

    async pushSyncWrites(request: Parameters<typeof accountRequests.pushSyncWrites>[1]) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.pushSyncWrites(stores, request, new Date()),
      );
    }

    async recordReadMeal(request: Parameters<typeof accountRequests.recordReadMeal>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.recordReadMeal(stores, request, now),
      );
    }

    async recordPluginWeight(
      request: Parameters<typeof accountRequests.recordPluginWeight>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.recordPluginWeight(stores, request, now),
      );
    }

    async correctPluginWeight(
      request: Parameters<typeof accountRequests.correctPluginWeight>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.correctPluginWeight(stores, request, now),
      );
    }

    async deleteReadMeal(request: Parameters<typeof accountRequests.deleteReadMeal>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.deleteReadMeal(stores, request, now),
      );
    }

    async proposePluginGoals(
      request: Parameters<typeof accountRequests.proposePluginGoals>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.proposePluginGoals(stores, request, now),
      );
    }

    async decidePluginGoal(
      request: Parameters<typeof accountRequests.decidePluginGoal>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.decidePluginGoal(stores, request, now),
      );
    }

    async readToday(now: Date) {
      return this.answerWithRequestLog((stores) => accountRequests.readToday(stores, now));
    }

    async pullSyncChanges(request: { clientState: SyncClientState; afterSequence: number }) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.pullSyncChanges(stores, request, new Date()),
      );
    }

    async pullSyncHistory(request: Parameters<typeof accountRequests.pullSyncHistory>[1]) {
      return this.answer((stores) => accountRequests.pullSyncHistory(stores, request, new Date()));
    }

    async receiveMealPhoto(request: { photoId: RecordId; photo: ArrayBuffer }) {
      return this.answer((stores) => accountRequests.receiveMealPhoto(stores, request, new Date()));
    }

    async readMealPhoto(photoId: RecordId): Promise<ArrayBuffer | undefined> {
      return this.answer((stores) => accountRequests.readMealPhoto(stores, photoId));
    }

    async findLastEstimationAttemptConclusionOfMeal(mealId: RecordId) {
      return this.answer((stores) =>
        accountRequests.findLastEstimationAttemptConclusionOfMeal(stores, mealId),
      );
    }

    async watchReply(sentTextId: RecordId): Promise<ReadableStream<Uint8Array> | undefined> {
      return this.answer((stores) => accountRequests.watchReply(stores, sentTextId));
    }

    async previewGoalSetup(
      request: Parameters<typeof accountRequests.previewGoalSetup>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.previewGoalSetup(stores, request, now),
      );
    }

    async proposeGoals(request: Parameters<typeof accountRequests.proposeGoals>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.proposeGoals(stores, request, now),
      );
    }

    async assessCustomTargetWeight(
      request: Parameters<typeof accountRequests.assessCustomTargetWeight>[1],
      now: Date,
    ) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.assessCustomTargetWeight(stores, request, now),
      );
    }

    async decideGoal(request: Parameters<typeof accountRequests.decideGoal>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.decideGoal(stores, request, now),
      );
    }

    async offerGoalEase(request: Parameters<typeof accountRequests.offerGoalEase>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.offerGoalEase(stores, request, now),
      );
    }

    async startGoalRest(request: Parameters<typeof accountRequests.startGoalRest>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.startGoalRest(stores, request, now),
      );
    }

    async endGoalRest(request: Parameters<typeof accountRequests.endGoalRest>[1], now: Date) {
      return this.answerWithRequestLog((stores) =>
        accountRequests.endGoalRest(stores, request, now),
      );
    }

    async findTermsAgreementRequirement() {
      return this.answer((stores) => accountRequests.findTermsAgreementRequirement(stores));
    }

    async agreeToTerms(request: Parameters<typeof accountRequests.agreeToTerms>[1]) {
      return this.answer((stores) => accountRequests.agreeToTerms(stores, request, new Date()));
    }

    async reportSubscriptionTransaction(
      report: Parameters<typeof accountRequests.reportSubscriptionTransaction>[1],
    ) {
      return this.answer((stores) =>
        accountRequests.reportSubscriptionTransaction(stores, report, new Date()),
      );
    }

    async receiveAppStoreServerNotification(
      notification: Parameters<typeof accountRequests.receiveAppStoreServerNotification>[1],
    ) {
      return this.answer((stores) =>
        accountRequests.receiveAppStoreServerNotification(stores, notification, new Date()),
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
        ...(await this.createRequestStores(accountId)),
        estimationProvider: createEstimationProvider(this.env, accountId),
        searchShopItem: createShopItemSearch(this.env.EATING_OUT, { accountId }),
        conversationProvider: createConversationProvider(this.env, accountId),
        listShopMenu:
          this.env.USES_EATING_OUT === "true"
            ? createShopMenuList(this.env.EATING_OUT, { accountId })
            : undefined,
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

    private async createRequestStores(accountId: string): Promise<RequestStores> {
      const db = drizzle(this.ctx.storage);
      const records = createRecordKindStores(
        this.ctx.storage,
        await readSubscriptionAccount(this.env, accountId),
      );
      return {
        ledger: createLedgerStore(this.ctx.storage),
        records,
        writeRecordChanges: createRecordChangeWriter(this.ctx.storage),
        firstSignIn: createFirstSignInStore(db),
        termsAgreement: createTermsAgreementStore(db),
        subscriptionTransaction: createSubscriptionTransactionStore(db),
        mealPhotoArchive: createMealPhotoArchive(this.env.PHOTOS, accountId),
        openReplyStream: (sentTextId) => createReplyStream(this.replyWatchers, records, sentTextId),
      };
    }

    private answerWithRequestLog<Result>(
      run: (
        stores: RequestStores,
      ) => LoggedAccountResponse<Result> | Promise<LoggedAccountResponse<Result>>,
    ): Promise<{ result: Result; requestLog: AccountRequestLog }> {
      return this.answer(async (stores) => {
        const { result, requestLog, usageEvents } = await run(stores);
        return { result: { result, requestLog }, usageEvents };
      });
    }

    // 要求ごとに張るかを選ぶと時刻を動かす記録を書いた要求で張り忘れるので、どの要求のあとも張り直す（#778）
    private async answer<Result>(
      run: (stores: RequestStores) => AccountResponse<Result> | Promise<AccountResponse<Result>>,
    ): Promise<Result> {
      const accountId = this.identifyAccount();
      const stores = await this.createRequestStores(accountId);
      return this.armAlarmAndSendUsageEvents(accountId, await run(stores), async () => {
        const nextAlarmAt = computeNextAlarmAt(stores.records, new Date());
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

type RequestStores = Omit<
  AccountStores,
  | "estimationProvider"
  | "searchShopItem"
  | "conversationProvider"
  | "listShopMenu"
  | "mealFeedbackProvider"
  | "replyWatchers"
  | "armAlarmAt"
  | "eraseRecords"
>;
