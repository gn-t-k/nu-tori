import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { applySyncWrites } from "../../domain/apply-sync-writes";
import { computeNextAlarmAt } from "../../domain/compute-next-alarm-at";
import {
  ensureSyncWriteAllowance,
  type SyncWriteAllowanceExhaustedError,
} from "../../domain/ensure-sync-write-allowance";
import { pullSyncChanges } from "../../domain/pull-sync-changes";
import { pullSyncHistory } from "../../domain/pull-sync-history";
import { receiveMealPhoto } from "../../domain/receive-meal-photo";
import { recordFirstSignIn } from "../../domain/record-first-sign-in";
import type { RecordId } from "../../domain/record-id";
import { runAccountAlarm } from "../../domain/run-account-alarm";
import type { SyncClientState } from "../../domain/sync-client-state";
import type { SyncPushSource } from "../../domain/sync-push-source";
import type { SyncWrite } from "../../domain/sync-write";
import type { UsageEvent } from "../../domain/usage-event";
import { assessCustomTargetWeight } from "../../goal/domain/assess-custom-target-weight";
import { decideGoal } from "../../goal/domain/decide-goal";
import { endGoalRest } from "../../goal/domain/end-goal-rest";
import { offerGoalEase } from "../../goal/domain/goal-ease";
import { judgeGoalProgress } from "../../goal/domain/judge-goal-progress";
import { previewGoalSetup } from "../../goal/domain/preview-goal-setup";
import { proposeGoals } from "../../goal/domain/propose-goals";
import { startGoalRest } from "../../goal/domain/start-goal-rest";
import { readKeptMealPhoto } from "../../meal/domain/read-kept-meal-photo";
import { findLastEstimationAttemptConclusionOfMeal } from "../../meal-estimation-status/domain/find-last-estimation-attempt-conclusion-of-meal";
import {
  composePluginWeightCorrection,
  type PluginWeightCorrection,
} from "../../plugin/domain/compose-plugin-weight-correction";
import {
  composePluginWeightWrite,
  type PluginWeightRequest,
} from "../../plugin/domain/compose-plugin-weight-write";
import {
  composePluginGoalDecision,
  type PluginGoalDecisionRequest,
} from "../../plugin/domain/compose-plugin-goal-decision";
import { composeReadMealWrite } from "../../plugin/domain/compose-read-meal-write";
import { deriveRecordId } from "../../plugin/domain/derive-record-id";
import { ensureReadMeal } from "../../plugin/domain/ensure-read-meal";
import { findCorrectableWeight } from "../../plugin/domain/find-correctable-weight";
import { findPluginTimeZone } from "../../plugin/domain/find-plugin-time-zone";
import { PluginGoalAlreadyReplacedError } from "../../plugin/domain/plugin-goal-already-replaced-error";
import { PluginRecordAlreadyDeletedError } from "../../plugin/domain/plugin-record-already-deleted-error";
import {
  type PluginGoalProposalsRequest,
  proposePluginGoals,
} from "../../plugin/domain/propose-plugin-goals";
import type { ReadMealRequest } from "../../plugin/domain/read-meal-request";
import { readPluginMeal, readPluginToday } from "../../plugin/domain/read-plugin-today";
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

  pushSyncWrites: (stores: PushStores, request: PushRequest, now: Date) =>
    answerPushed(push(stores, request, now), ({ results }) => results),

  recordReadMeal: async (stores: PushStores, request: ReadMealRequest, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const recorded = await R.pipe(
      composeReadMealWrite(request, { now, timeZone }),
      R.andThen((write) =>
        R.pipe(
          pushNewPluginRecord(
            stores,
            { clientId: request.clientId, timeZone, write },
            { store: stores.records.meal, id: write.meal.id },
            now,
          ),
          R.map((pushed) => ({ ...pushed, mealId: write.meal.id })),
        ),
      ),
    );
    return answerPushed(recorded, ({ status, mealId }) => ({
      status,
      meal: readPluginMeal(stores.records, mealId),
      today: readPluginToday(stores.records, { timeZone, now }),
    }));
  },

  recordPluginWeight: async (stores: PushStores, request: PluginWeightRequest, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const recorded = await R.pipe(
      composePluginWeightWrite(request, { now, timeZone }),
      R.andThen((write) =>
        R.pipe(
          pushNewPluginRecord(
            stores,
            { clientId: request.clientId, timeZone, write },
            { store: stores.records.weightRecord, id: write.weightRecord.id },
            now,
          ),
          R.map((pushed) => ({ ...pushed, weightId: write.weightRecord.id })),
        ),
      ),
    );
    return answerPushed(recorded, ({ status, weightId }) => ({
      status,
      weightId,
      today: readPluginToday(stores.records, { timeZone, now }),
    }));
  },

  correctPluginWeight: async (stores: PushStores, request: PluginWeightCorrection, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const { clientId, correctsWeightId: weightId } = request;
    const corrected = await R.pipe(
      composePluginWeightCorrection(request, { now, timeZone }),
      R.andThen((toWrite) =>
        R.pipe(
          findCorrectableWeight({ ...stores.records, ledger: stores.ledger }, weightId),
          R.map(toWrite),
        ),
      ),
      R.andThen((write) =>
        stores.ledger.findWriteReceipt(write.id) === undefined
          ? R.pipe(
              pushPluginWrite(stores, { clientId, timeZone, write }, now),
              R.map((pushed) => ({ ...pushed, status: "recorded" as const })),
            )
          : R.succeed({ ...nothingPushed, status: "already_recorded" as const }),
      ),
    );
    return answerPushed(corrected, ({ status }) => ({
      status,
      weightId,
      today: readPluginToday(stores.records, { timeZone, now }),
    }));
  },

  deleteReadMeal: async (
    stores: PushStores,
    { clientId, mealId }: { clientId: string; mealId: RecordId },
    now: Date,
  ) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const writeId = await deriveRecordId("delete_read_meal", clientId, mealId);
    const deleted: R.Result<
      Pushed & { status: "deleted" | "already_deleted" },
      R.InferFailure<typeof ensureReadMeal> | SyncWriteAllowanceExhaustedError
    > = stores.records.meal.hasDeletion(mealId)
      ? R.succeed({ ...nothingPushed, status: "already_deleted" as const })
      : R.pipe(
          ensureReadMeal(stores.records.meal, mealId),
          R.andThen(() =>
            pushPluginWrite(
              stores,
              { clientId, timeZone, write: { id: writeId, type: "delete_meal", mealId } },
              now,
            ),
          ),
          R.map((pushed) => ({ ...pushed, status: "deleted" as const })),
        );
    return answerPushed(deleted, ({ status }) => ({
      status,
      today: readPluginToday(stores.records, { timeZone, now }),
    }));
  },

  proposePluginGoals: (stores: PushStores, request: PluginGoalProposalsRequest, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const caughtUp = catchUpGoalProgressFromPlugin(stores, { timeZone, now });
    return {
      result: proposePluginGoals(stores.records, request, { now, timeZone }),
      usageEvents: caughtUp.usageEvents,
      requestLog: { reviewedWeekCount: caughtUp.reviewedWeekCount },
    } satisfies LoggedAccountResponse<unknown>;
  },

  decidePluginGoal: async (stores: PushStores, request: PluginGoalDecisionRequest, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const decision = await composePluginGoalDecision(request, timeZone);
    const answered = answerGoalWrite(stores, decision, now, decideGoal);
    const isReplaced =
      stores.records.goal.findByDecisionRequest(decision.requestId)?.closure !== undefined;
    return {
      ...answered,
      result: R.pipe(
        answered.result,
        R.andThen((decided) =>
          isReplaced ? R.fail(new PluginGoalAlreadyReplacedError()) : R.succeed(decided),
        ),
        R.map((decided) => ({
          decision: decided,
          today: readPluginToday(stores.records, { timeZone, now }),
        })),
      ),
    } satisfies LoggedAccountResponse<unknown>;
  },

  readToday: (stores: PushStores, now: Date) => {
    const timeZone = findPluginTimeZone(stores.records.latestTimeZone);
    const caughtUp = catchUpGoalProgressFromPlugin(stores, { timeZone, now });
    return {
      result: readPluginToday(stores.records, { timeZone, now }),
      usageEvents: caughtUp.usageEvents,
      requestLog: { reviewedWeekCount: caughtUp.reviewedWeekCount },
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
  ) => answerGoalWrite(stores, request, now, decideGoal),

  offerGoalEase: (
    stores: Pick<AccountStores, "records" | "writeRecordChanges">,
    request: Parameters<typeof offerGoalEase>[1],
    now: Date,
  ) => answerGoalSetup(stores, request, now, offerGoalEase),

  startGoalRest: (
    stores: Pick<AccountStores, "writeRecordChanges" | "records">,
    request: Parameters<typeof startGoalRest>[2],
    now: Date,
  ) => answerGoalWrite(stores, request, now, startGoalRest),

  endGoalRest: (
    stores: Pick<AccountStores, "writeRecordChanges" | "records">,
    request: Parameters<typeof endGoalRest>[2],
    now: Date,
  ) => answerGoalWrite(stores, request, now, endGoalRest),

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

type PushStores = Pick<AccountStores, "ledger" | "records" | "writeRecordChanges">;

type PushRequest = { source: SyncPushSource; writes: SyncWrite[]; isFinalBatch: boolean };

type Pushed = {
  results: ReturnType<typeof applySyncWrites>["results"];
  usageEvents: UsageEvent[];
  reviewedWeekCount: number | undefined;
};

const nothingPushed: Pushed = { results: [], usageEvents: [], reviewedWeekCount: undefined };

const push = (
  stores: PushStores,
  request: PushRequest,
  now: Date,
): R.Result<Pushed, SyncWriteAllowanceExhaustedError> =>
  R.pipe(
    ensureSyncWriteAllowance(stores.ledger, now),
    R.map(() => {
      const { results, usageEvents } = applySyncWrites(stores.ledger, stores.records, {
        ...request,
        receivedAt: now,
      });
      const caughtUp = request.isFinalBatch
        ? match(request.source)
            .with({ type: "device" }, ({ clientState: { timeZone } }) =>
              catchUpGoalProgress(stores, { timeZone, now }),
            )
            .with({ type: "plugin" }, ({ timeZone }) =>
              catchUpGoalProgressFromPlugin(stores, { timeZone, now }),
            )
            .exhaustive()
        : notCaughtUp;
      return {
        results,
        usageEvents: [...usageEvents, ...caughtUp.usageEvents],
        reviewedWeekCount: caughtUp.reviewedWeekCount,
      };
    }),
  );

type PluginWrite = { clientId: string; timeZone: string; write: SyncWrite };

const pushPluginWrite = (
  stores: PushStores,
  { clientId, timeZone, write }: PluginWrite,
  now: Date,
): R.Result<Pushed, SyncWriteAllowanceExhaustedError> =>
  R.pipe(
    push(
      stores,
      { source: { type: "plugin", clientId, timeZone }, writes: [write], isFinalBatch: true },
      now,
    ),
    R.inspect(({ results }) => {
      ensureApplied(results);
    }),
  );

const ensureApplied = (results: Pushed["results"]): void => {
  for (const { outcome } of results) {
    if (outcome.result === "rejected") {
      throw new Error(`確かめたプラグインの書き込みを、帳簿が断った: ${outcome.reason}`);
    }
  }
};

const pushNewPluginRecord = (
  stores: PushStores,
  pluginWrite: PluginWrite,
  {
    store,
    id,
  }: {
    store: { find: (id: RecordId) => unknown; hasDeletion: (id: RecordId) => boolean };
    id: RecordId;
  },
  now: Date,
): R.Result<
  Pushed & { status: "recorded" | "already_recorded" },
  SyncWriteAllowanceExhaustedError | PluginRecordAlreadyDeletedError
> => {
  if (store.hasDeletion(id)) {
    return R.fail(new PluginRecordAlreadyDeletedError());
  }
  // 書き込みの数の上限に届いたあとも、やり直しには記録済みと答える
  return store.find(id) === undefined
    ? R.pipe(
        pushPluginWrite(stores, pluginWrite, now),
        R.map((pushed) => ({ ...pushed, status: "recorded" as const })),
      )
    : R.succeed({ ...nothingPushed, status: "already_recorded" as const });
};

const answerPushed = <TPushed extends Pushed, TAnswer, TError>(
  pushed: R.Result<TPushed, TError>,
  toAnswer: (pushed: TPushed) => TAnswer,
): LoggedAccountResponse<R.Result<TAnswer, TError>> => ({
  result: R.pipe(pushed, R.map(toAnswer)),
  usageEvents: R.isSuccess(pushed) ? pushed.value.usageEvents : [],
  requestLog: {
    reviewedWeekCount: R.isSuccess(pushed) ? pushed.value.reviewedWeekCount : undefined,
  },
});

type CaughtUp = Pick<Pushed, "reviewedWeekCount" | "usageEvents">;

const notCaughtUp: CaughtUp = { reviewedWeekCount: undefined, usageEvents: [] };

// 端末には送り待ちの記録が残っていることがある。先に見直すと、その記録が無いまま先週が確定するので、端末を使う人の見直しは端末の要求に任せる
const catchUpGoalProgressFromPlugin = (
  stores: PushStores,
  situation: { timeZone: string; now: Date },
): CaughtUp =>
  stores.ledger.findLatestDeviceRequestReceivedAt() === undefined
    ? catchUpGoalProgress(stores, situation)
    : notCaughtUp;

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

// プラグインの要求でも、端末を待たずに見直す。見直しを残したまま目標を替えると、その週に当たっていた1日の目安が分からなくなる
const answerGoalWrite = <Request extends { timeZone: string }, Answer, TError>(
  stores: Pick<AccountStores, "writeRecordChanges" | "records">,
  request: Request,
  now: Date,
  write: (
    writeRecordChanges: AccountStores["writeRecordChanges"],
    records: AccountStores["records"],
    request: Request,
    now: Date,
  ) => R.Result<{ answer: Answer; usageEvents: UsageEvent[] }, TError>,
): LoggedAccountResponse<R.Result<Answer, TError>> => {
  const caughtUp = catchUpGoalProgress(stores, { timeZone: request.timeZone, now });
  const written = write(stores.writeRecordChanges, stores.records, request, now);
  return {
    result: R.pipe(
      written,
      R.map(({ answer }) => answer),
    ),
    usageEvents: [
      ...caughtUp.usageEvents,
      ...(R.isSuccess(written) ? written.value.usageEvents : []),
    ],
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
