import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { applySyncWrites } from "../../domain/apply-sync-writes";
import { computeNextAlarmAt } from "../../domain/compute-next-alarm-at";
import { ensureSyncWriteAllowance } from "../../domain/ensure-sync-write-allowance";
import { pullSyncChanges } from "../../domain/pull-sync-changes";
import { pullSyncHistory } from "../../domain/pull-sync-history";
import { receiveMealPhoto } from "../../domain/receive-meal-photo";
import { recordFirstSignIn } from "../../domain/record-first-sign-in";
import type { RecordId } from "../../domain/record-id";
import { runAccountAlarm } from "../../domain/run-account-alarm";
import type { SyncClientState } from "../../domain/sync-client-state";
import type { SyncWrite } from "../../domain/sync-write";
import type { UsageEvent } from "../../domain/usage-event";
import { assessCustomTargetWeight } from "../../goal/domain/assess-custom-target-weight";
import { decideGoal } from "../../goal/domain/decide-goal";
import { judgeGoalProgress } from "../../goal/domain/judge-goal-progress";
import { previewGoalSetup } from "../../goal/domain/preview-goal-setup";
import { proposeGoals } from "../../goal/domain/propose-goals";
import { readKeptMealPhoto } from "../../meal/domain/read-kept-meal-photo";
import { findLastEstimationAttemptConclusionOfMeal } from "../../meal-estimation-status/domain/find-last-estimation-attempt-conclusion-of-meal";
import {
  type ReportedRecord,
  reportSubscriptionTransaction,
  type SubscriptionTransactionReport,
} from "../../subscription/domain/report-subscription-transaction";
import {
  type AppStoreServerNotificationReceipt,
  type AppStoreServerNotificationResult,
  receiveAppStoreServerNotification,
} from "../../subscription/domain/receive-app-store-server-notification";
import { agreeToTerms } from "../../terms-agreement/domain/agree-to-terms";
import { findTermsAgreementRequirement } from "../../terms-agreement/domain/find-terms-agreement-requirement";
import { recordSignInTermsAgreement } from "../../terms-agreement/domain/record-sign-in-terms-agreement";
import { catchUpSubscriptionStatusChange } from "../../subscription-status/domain/catch-up-subscription-status-change";
import { reviewUnreviewedWeeks } from "../../weekly-review/domain/review-unreviewed-weeks";
import type { AccountResponse, LoggedAccountResponse } from "./account-response";
import type { AccountStores } from "./account-stores";

export const accountRequests = {
  recordFirstSignIn: (
    stores: Pick<AccountStores, "firstSignIn" | "writeRecordChanges" | "termsAgreement">,
    signIn: Parameters<typeof recordFirstSignIn>[2] & { agreedTermsVersion: string | undefined },
  ): AccountResponse<void> => {
    const usageEvents = recordFirstSignIn(stores.writeRecordChanges, stores.firstSignIn, signIn);
    recordSignInTermsAgreement(stores.termsAgreement, signIn);
    return { ...respond(undefined), usageEvents };
  },

  pushSyncWrites: (
    stores: Pick<AccountStores, "ledger" | "records" | "writeRecordChanges">,
    request: { clientState: SyncClientState; writes: SyncWrite[]; isFinalBatch: boolean },
    now: Date,
  ) => {
    const pushed = R.pipe(
      ensureSyncWriteAllowance(stores.ledger, now),
      R.map(() => {
        const { results, usageEvents } = applySyncWrites(stores.ledger, stores.records, {
          ...request,
          receivedAt: now,
        });
        const caughtUp = request.isFinalBatch
          ? catchUpGoalProgress(stores, { timeZone: request.clientState.timeZone, now })
          : { reviewedWeekCount: undefined, usageEvents: [] };
        return {
          results,
          usageEvents: [...usageEvents, ...caughtUp.usageEvents],
          reviewedWeekCount: caughtUp.reviewedWeekCount,
        };
      }),
    );
    return {
      result: R.pipe(
        pushed,
        R.map(({ results }) => results),
      ),
      usageEvents: R.isSuccess(pushed) ? [...pushed.value.usageEvents] : [],
      requestLog: {
        reviewedWeekCount: R.isSuccess(pushed) ? pushed.value.reviewedWeekCount : undefined,
      },
    } satisfies LoggedAccountResponse<unknown>;
  },

  pullSyncChanges: (
    stores: Pick<AccountStores, "ledger" | "records" | "writeRecordChanges">,
    request: { clientState: SyncClientState; afterSequence: number },
    now: Date,
  ) => {
    const caughtUp = catchUpGoalProgress(stores, {
      timeZone: request.clientState.timeZone,
      now,
    });
    catchUpSubscriptionStatusChange(stores.writeRecordChanges, stores.records, now);
    const { usageEvents, ...pulled } = pullSyncChanges(stores.ledger, stores.records, {
      ...request,
      receivedAt: now,
    });
    return {
      result: pulled,
      usageEvents: [...caughtUp.usageEvents, ...usageEvents],
      requestLog: { reviewedWeekCount: caughtUp.reviewedWeekCount },
    } satisfies LoggedAccountResponse<unknown>;
  },

  pullSyncHistory: (
    stores: Pick<AccountStores, "ledger" | "records">,
    request: { kinds: readonly string[]; beforeSequence: number | undefined; timeZone: string },
    now: Date,
  ) => respond(pullSyncHistory(stores.ledger, stores.records, { ...request, receivedAt: now })),

  receiveMealPhoto: async (
    stores: Pick<AccountStores, "writeRecordChanges" | "records" | "mealPhotoArchive">,
    request: { photoId: RecordId; photo: ArrayBuffer },
    now: Date,
  ) => {
    const received = await receiveMealPhoto(
      stores.writeRecordChanges,
      stores.records,
      stores.mealPhotoArchive,
      { ...request, receivedAt: now },
    );
    return {
      result: received,
      usageEvents: R.isFailure(received)
        ? match(received.error)
            .with({ name: "MealPhotoLimitExceededError" }, () => [])
            .with({ name: "MealPhotoReceiptFailedError" }, ({ stage }) => [
              { name: "meal_photo_receipt_failed" as const, stage },
            ])
            .exhaustive()
        : [],
    } satisfies AccountResponse<unknown>;
  },

  readMealPhoto: async (
    stores: Pick<AccountStores, "records" | "mealPhotoArchive">,
    photoId: RecordId,
  ): Promise<AccountResponse<ArrayBuffer | undefined>> =>
    respond(await readKeptMealPhoto(stores.records.mealPhoto, stores.mealPhotoArchive, photoId)),

  findLastEstimationAttemptConclusionOfMeal: (
    stores: Pick<AccountStores, "records">,
    mealId: RecordId,
  ) => respond(findLastEstimationAttemptConclusionOfMeal(stores.records, mealId)),

  watchReply: (
    stores: Pick<AccountStores, "openReplyStream">,
    sentTextId: RecordId,
  ): AccountResponse<ReadableStream<Uint8Array> | undefined> =>
    respond(stores.openReplyStream(sentTextId)),

  previewGoalSetup: (
    stores: Pick<AccountStores, "records" | "writeRecordChanges">,
    request: Parameters<typeof previewGoalSetup>[1],
    now: Date,
  ) => answerGoalSetup(stores, request, now, previewGoalSetup),

  proposeGoals: (
    stores: Pick<AccountStores, "records" | "writeRecordChanges">,
    request: Parameters<typeof proposeGoals>[1],
    now: Date,
  ) => answerGoalSetup(stores, request, now, proposeGoals),

  assessCustomTargetWeight: (
    stores: Pick<AccountStores, "records" | "writeRecordChanges">,
    request: Parameters<typeof assessCustomTargetWeight>[1],
    now: Date,
  ) => answerGoalSetup(stores, request, now, assessCustomTargetWeight),

  decideGoal: (
    stores: Pick<AccountStores, "writeRecordChanges" | "records">,
    request: Parameters<typeof decideGoal>[2],
    now: Date,
  ) => {
    const caughtUp = catchUpGoalProgress(stores, { timeZone: request.timeZone, now });
    const decided = decideGoal(stores.writeRecordChanges, stores.records, request, now);
    return {
      result: R.pipe(
        decided,
        R.map(({ decision }) => decision),
      ),
      usageEvents: [
        ...caughtUp.usageEvents,
        ...(R.isSuccess(decided) ? decided.value.usageEvents : []),
      ],
      requestLog: { reviewedWeekCount: caughtUp.reviewedWeekCount },
    } satisfies LoggedAccountResponse<unknown>;
  },

  findTermsAgreementRequirement: (stores: Pick<AccountStores, "termsAgreement">) =>
    respond(findTermsAgreementRequirement(stores.termsAgreement)),

  agreeToTerms: (
    stores: Pick<AccountStores, "termsAgreement">,
    request: Parameters<typeof agreeToTerms>[1],
    now: Date,
  ) => respond(agreeToTerms(stores.termsAgreement, request, now)),

  reportSubscriptionTransaction: (
    stores: Pick<AccountStores, "writeRecordChanges" | "records" | "subscriptionTransaction">,
    report: SubscriptionTransactionReport,
    now: Date,
  ): AccountResponse<ReportedRecord[]> => {
    const { records, usageEvents } = reportSubscriptionTransaction(
      stores.writeRecordChanges,
      stores,
      report,
      now,
    );
    return { result: records, usageEvents };
  },

  receiveAppStoreServerNotification: (
    stores: Pick<AccountStores, "writeRecordChanges" | "records" | "subscriptionTransaction">,
    notification: AppStoreServerNotificationReceipt,
    now: Date,
  ): AccountResponse<AppStoreServerNotificationResult> => {
    const { result, usageEvents } = receiveAppStoreServerNotification(
      stores.writeRecordChanges,
      stores,
      notification,
      now,
    );
    return { result, usageEvents };
  },

  deleteRecords: async (stores: Pick<AccountStores, "eraseRecords">): Promise<void> => {
    await stores.eraseRecords();
  },

  // Cloudflare は失敗したアラームをやり直すので、やり直しに任せた仕事を除いた次の時刻をアラームの中で張る
  runAlarm: async (
    stores: Pick<
      AccountStores,
      | "writeRecordChanges"
      | "records"
      | "mealPhotoArchive"
      | "estimationProvider"
      | "searchShopItem"
      | "conversationProvider"
      | "listShopMenu"
      | "mealFeedbackProvider"
      | "replyWatchers"
      | "armAlarmAt"
    >,
  ) => {
    const { usageEvents, ...ran } = await runAccountAlarm(
      stores.writeRecordChanges,
      stores.records,
      {
        ...stores,
        armAlarm: () => armNextAlarm(stores),
      },
    );
    return { result: ran, usageEvents } satisfies AccountResponse<unknown>;
  },
};

const catchUpGoalProgress = (
  stores: Pick<AccountStores, "records" | "writeRecordChanges">,
  situation: { timeZone: string; now: Date },
): { reviewedWeekCount: number; usageEvents: UsageEvent[] } => {
  const judged = judgeGoalProgress(stores.writeRecordChanges, stores.records, situation);
  const reviewed = reviewUnreviewedWeeks(stores.writeRecordChanges, stores.records, situation);
  return {
    reviewedWeekCount: reviewed.reviewedWeekCount,
    usageEvents: [...judged.usageEvents, ...reviewed.usageEvents],
  };
};

const answerGoalSetup = <Request extends { timeZone: string }, Result>(
  stores: Pick<AccountStores, "records" | "writeRecordChanges">,
  request: Request,
  now: Date,
  answer: (records: AccountStores["records"], request: Request, now: Date) => Result,
): LoggedAccountResponse<Result> => {
  const caughtUp = catchUpGoalProgress(stores, { timeZone: request.timeZone, now });
  return {
    ...respond(answer(stores.records, request, now)),
    usageEvents: caughtUp.usageEvents,
    requestLog: { reviewedWeekCount: caughtUp.reviewedWeekCount },
  };
};

const respond = <Result>(result: Result): AccountResponse<Result> => ({ result, usageEvents: [] });

const armNextAlarm = async (
  stores: Pick<AccountStores, "records" | "armAlarmAt">,
): Promise<void> => {
  const alarmAt = computeNextAlarmAt(stores.records, new Date());
  if (alarmAt !== undefined) {
    await stores.armAlarmAt(alarmAt);
  }
};
