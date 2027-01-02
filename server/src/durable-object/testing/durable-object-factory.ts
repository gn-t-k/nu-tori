import { composeFactory, defineFactory } from "@praha/drizzle-factory";
import { generateRecordId } from "../../domain/record-id";
import { durableObjectTables } from "../durable-object-tables";

const schema = durableObjectTables;

const firstSignIns = defineFactory({
  schema,
  table: "firstSignIns",
  resolver: ({ sequence }) => ({
    id: `first-sign-in-${sequence}`,
    startedOn: "2026-01-01",
    signedInAt: new Date("2026-01-01T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const syncRequestLogs = defineFactory({
  schema,
  table: "syncRequestLogs",
  resolver: ({ sequence }) => ({
    id: `request-log-${sequence}`,
    receivedAt: new Date("2026-01-01T00:00:00Z"),
  }),
});

const syncPushLogs = defineFactory({
  schema,
  table: "syncPushLogs",
  resolver: ({ use }) => ({
    // use は、指定されなかったときだけ呼ばれるよう関数で包む
    syncRequestLogId: () =>
      use(syncRequestLogs)
        .create()
        .then((log) => log.id),
    isFinalBatch: true,
  }),
});

const syncPluginRequestLogs = defineFactory({
  schema,
  table: "syncPluginRequestLogs",
  resolver: ({ use }) => ({
    syncRequestLogId: () =>
      use(syncPushLogs)
        .create()
        .then((log) => log.syncRequestLogId),
    oauthClientId: "client-1",
  }),
});

const syncWriteReceipts = defineFactory({
  schema,
  table: "syncWriteReceipts",
  resolver: ({ sequence, use }) => ({
    id: `write-${sequence}`,
    syncRequestLogId: () =>
      use(syncPushLogs)
        .create()
        .then((log) => log.syncRequestLogId),
    positionInRequest: 0,
    kind: "create" as const,
    recordType: "weight_record" as const,
    recordId: generateRecordId(),
    result: "applied" as const,
  }),
});

const syncWriteRejections = defineFactory({
  schema,
  table: "syncWriteRejections",
  resolver: ({ use }) => ({
    syncWriteReceiptId: () =>
      use(syncWriteReceipts)
        .create({ result: "rejected" })
        .then((receipt) => receipt.id),
    reason: "out_of_range" as const,
  }),
});

const recordChanges = defineFactory({
  schema,
  table: "recordChanges",
  resolver: ({ sequence }) => ({
    sequence,
    recordType: "weight_record" as const,
    recordId: generateRecordId(),
  }),
});

const weightRecords = defineFactory({
  schema,
  table: "weightRecords",
  resolver: () => ({
    id: generateRecordId(),
    weightKg: 60.5,
    measuredAt: new Date("2026-01-01T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const importedWeightRecords = defineFactory({
  schema,
  table: "importedWeightRecords",
  resolver: ({ sequence, use }) => ({
    weightRecordId: () =>
      use(weightRecords)
        .create()
        .then((record) => record.id),
    sourceAppName: "Health",
    sourceBundleId: "com.example.health",
    healthkitSampleUuid: `weight-sample-${sequence}`,
  }),
});

const importedBodyFatPercentages = defineFactory({
  schema,
  table: "importedBodyFatPercentages",
  resolver: ({ sequence, use }) => ({
    weightRecordId: () =>
      use(importedWeightRecords)
        .create()
        .then((record) => record.weightRecordId),
    bodyFatPercentage: 20.5,
    healthkitSampleUuid: `body-fat-sample-${sequence}`,
  }),
});

const weightRecordDeletions = defineFactory({
  schema,
  table: "weightRecordDeletions",
  resolver: ({ use }) => ({
    syncWriteReceiptId: () =>
      use(syncWriteReceipts)
        .create()
        .then((receipt) => receipt.id),
  }),
});

const syncWriteRecordChanges = defineFactory({
  schema,
  table: "syncWriteRecordChanges",
  resolver: ({ use }) => ({
    recordChangeSequence: () =>
      use(recordChanges)
        .create()
        .then((change) => change.sequence),
    syncWriteReceiptId: () =>
      use(syncWriteReceipts)
        .create({ kind: "update" })
        .then((receipt) => receipt.id),
  }),
});

const weightRecordWeightCorrections = defineFactory({
  schema,
  table: "weightRecordWeightCorrections",
  resolver: ({ use }) => ({
    syncWriteReceiptId: () =>
      use(syncWriteReceipts)
        .create({ kind: "update" })
        .then((receipt) => receipt.id),
    weightKg: 61.0,
  }),
});

const weightRecordMeasuredAtCorrections = defineFactory({
  schema,
  table: "weightRecordMeasuredAtCorrections",
  resolver: ({ use }) => ({
    syncWriteReceiptId: () =>
      use(syncWriteReceipts)
        .create({ kind: "update" })
        .then((receipt) => receipt.id),
    measuredAt: new Date("2026-01-02T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const accountSettings = defineFactory({
  schema,
  table: "accountSettings",
  resolver: () => ({
    id: generateRecordId(),
    sendsUsageData: false,
  }),
});

const meals = defineFactory({
  schema,
  table: "meals",
  resolver: () => ({
    id: generateRecordId(),
    eatenAt: new Date("2026-01-01T00:00:00Z"),
    eatenAtUtcOffsetSeconds: 32_400,
    sentAt: new Date("2026-01-01T00:00:00Z"),
    sentTimeZone: "Asia/Tokyo",
    entryMethod: "captured" as const,
  }),
});

const sentTexts = defineFactory({
  schema,
  table: "sentTexts",
  resolver: () => ({
    id: generateRecordId(),
    body: "朝はパン",
    sentAt: new Date("2026-01-01T00:00:00Z"),
    sentTimeZone: "Asia/Tokyo",
  }),
});

const sentTextMeals = defineFactory({
  schema,
  table: "sentTextMeals",
  resolver: ({ use }) => ({
    mealId: () =>
      use(meals)
        .create({ entryMethod: "written" })
        .then((meal) => meal.id),
    sentTextId: () =>
      use(sentTexts)
        .create()
        .then((sentText) => sentText.id),
  }),
});

const estimationSchedules = defineFactory({
  schema,
  table: "estimationSchedules",
  resolver: ({ sequence }) => ({
    id: `estimation-schedule-${sequence}`,
    dueAt: new Date("2026-01-01T00:00:00Z"),
    countedOn: "2026-01-01",
  }),
});

const mealEstimationSchedules = defineFactory({
  schema,
  table: "mealEstimationSchedules",
  resolver: ({ use }) => ({
    estimationScheduleId: () =>
      use(estimationSchedules)
        .create()
        .then((schedule) => schedule.id),
    mealId: () =>
      use(meals)
        .create()
        .then((meal) => meal.id),
  }),
});

const estimationDeferrals = defineFactory({
  schema,
  table: "estimationDeferrals",
  resolver: ({ use }) => ({
    estimationScheduleId: () =>
      use(estimationSchedules)
        .create()
        .then((schedule) => schedule.id),
    deferredAt: new Date("2026-01-01T00:00:00Z"),
  }),
});

const estimations = defineFactory({
  schema,
  table: "estimations",
  resolver: ({ sequence, use }) => ({
    id: `estimation-${sequence}`,
    estimationScheduleId: () =>
      use(estimationSchedules)
        .create()
        .then((schedule) => schedule.id),
    startedAt: new Date("2026-01-01T00:00:00Z"),
  }),
});

const sentTextClassifications = defineFactory({
  schema,
  table: "sentTextClassifications",
  resolver: ({ use }) => ({
    sentTextId: () =>
      use(sentTexts)
        .create()
        .then((sentText) => sentText.id),
    classifiedAt: new Date("2026-01-01T03:00:01Z"),
    result: "conversation" as const,
  }),
});

const replyRequests = defineFactory({
  schema,
  table: "replyRequests",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    sentTextId: () =>
      use(sentTexts)
        .create()
        .then((sentText) => sentText.id),
    countedOn: "2026-01-01",
  }),
});

const classificationReplyRequests = defineFactory({
  schema,
  table: "classificationReplyRequests",
  resolver: ({ use }) => ({
    replyRequestId: () =>
      use(replyRequests)
        .create()
        .then((request) => request.id),
  }),
});

const replyRequestHalts = defineFactory({
  schema,
  table: "replyRequestHalts",
  resolver: ({ use }) => ({
    replyRequestId: () =>
      use(replyRequests)
        .create()
        .then((request) => request.id),
    haltedAt: new Date("2026-01-01T03:00:02Z"),
  }),
});

const replyGenerations = defineFactory({
  schema,
  table: "replyGenerations",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    replyRequestId: () =>
      use(replyRequests)
        .create()
        .then((request) => request.id),
    startedAt: new Date("2026-01-01T03:00:02Z"),
  }),
});

const replyGenerationAbandonments = defineFactory({
  schema,
  table: "replyGenerationAbandonments",
  resolver: ({ use }) => ({
    replyGenerationId: () =>
      use(replyGenerations)
        .create()
        .then((generation) => generation.id),
    abandonedAt: new Date("2026-01-01T03:10:00Z"),
  }),
});

const aiUtterances = defineFactory({
  schema,
  table: "aiUtterances",
  resolver: ({ use }) => ({
    replyGenerationId: () =>
      use(replyGenerations)
        .create()
        .then((generation) => generation.id),
    body: "お昼はしっかり食べられていますね。",
  }),
});

const goals = defineFactory({
  schema,
  table: "goals",
  resolver: () => ({
    id: generateRecordId(),
    startedOn: "2026-01-01",
    startingWeightTrendKg: 70,
    targetWeightKg: 70,
    decidedAt: new Date("2026-01-01T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const weightChangeGoals = defineFactory({
  schema,
  table: "weightChangeGoals",
  resolver: ({ use }) => ({
    goalId: () =>
      use(goals)
        .create({ targetWeightKg: 65 })
        .then((goal) => goal.id),
    deadlineOn: "2026-03-31",
    pacePlan: "standard" as const,
  }),
});

const goalClosures = defineFactory({
  schema,
  table: "goalClosures",
  resolver: ({ use }) => ({
    goalId: () =>
      use(goals)
        .create()
        .then((goal) => goal.id),
    nextGoalId: () =>
      use(goals)
        .create()
        .then((goal) => goal.id),
  }),
});

const expenditureEstimates = defineFactory({
  schema,
  table: "expenditureEstimates",
  resolver: () => ({
    id: generateRecordId(),
    effectiveOn: "2026-01-01",
    expenditureKcal: 2250,
    estimatedAt: new Date("2026-01-01T00:00:00Z"),
  }),
});

const initialExpenditureEstimates = defineFactory({
  schema,
  table: "initialExpenditureEstimates",
  resolver: ({ use }) => ({
    expenditureEstimateId: () =>
      use(expenditureEstimates)
        .create()
        .then((estimate) => estimate.id),
    source: "back_calculated" as const,
  }),
});

const dailyGuides = defineFactory({
  schema,
  table: "dailyGuides",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    goalId: () =>
      use(goals)
        .create()
        .then((goal) => goal.id),
    expenditureEstimateId: () =>
      use(expenditureEstimates)
        .create()
        .then((estimate) => estimate.id),
    effectiveOn: "2026-01-01",
    energyKcal: 2250,
    proteinG: 110,
    fatG: 60,
    carbohydrateG: 315,
  }),
});

const dailyGuideLimitHits = defineFactory({
  schema,
  table: "dailyGuideLimitHits",
  resolver: ({ use }) => ({
    dailyGuideId: () =>
      use(dailyGuides)
        .create()
        .then((guide) => guide.id),
    limitType: "minimum_energy" as const,
  }),
});

const goalAchievements = defineFactory({
  schema,
  table: "goalAchievements",
  resolver: ({ use }) => ({
    goalId: () =>
      use(weightChangeGoals)
        .create()
        .then((weightChange) => weightChange.goalId),
    achievedOn: "2026-02-01",
    judgedAt: new Date("2026-02-01T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const goalDeadlineConfirmations = defineFactory({
  schema,
  table: "goalDeadlineConfirmations",
  resolver: ({ use }) => ({
    goalId: () =>
      use(weightChangeGoals)
        .create()
        .then((weightChange) => weightChange.goalId),
    deadlineWeightTrendKg: 66,
    confirmedAt: new Date("2026-04-01T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const goalRests = defineFactory({
  schema,
  table: "goalRests",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    requestId: generateRecordId(),
    goalId: () =>
      use(weightChangeGoals)
        .create()
        .then((weightChange) => weightChange.goalId),
    startedOn: "2026-02-02",
    days: 7 as const,
    energyKcal: 2250,
    proteinG: 105,
    fatG: 65,
    carbohydrateG: 310,
    decidedAt: new Date("2026-02-02T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const goalRestEndings = defineFactory({
  schema,
  table: "goalRestEndings",
  resolver: ({ use }) => ({
    goalRestId: () =>
      use(goalRests)
        .create()
        .then((rest) => rest.id),
    endedOn: "2026-02-05",
    endedAt: new Date("2026-02-05T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const postDeadlineMaintenanceGoals = defineFactory({
  schema,
  table: "postDeadlineMaintenanceGoals",
  resolver: ({ use }) => ({
    goalId: () =>
      use(goals)
        .create()
        .then((goal) => goal.id),
  }),
});

const weeklyReviews = defineFactory({
  schema,
  table: "weeklyReviews",
  resolver: ({ sequence }) => ({
    id: generateRecordId(),
    effectiveOn: new Date(Date.UTC(2026, 0, 5 + 7 * sequence)).toISOString().slice(0, 10),
    reviewedAt: new Date("2026-01-05T00:00:00Z"),
    timeZone: "Asia/Tokyo",
  }),
});

const deferredWeeklyReviews = defineFactory({
  schema,
  table: "deferredWeeklyReviews",
  resolver: ({ use }) => ({
    weeklyReviewId: () =>
      use(weeklyReviews)
        .create()
        .then((review) => review.id),
    goalId: () =>
      use(goals)
        .create()
        .then((goal) => goal.id),
    reason: "no_weight" as const,
  }),
});

const reviewedExpenditureEstimates = defineFactory({
  schema,
  table: "reviewedExpenditureEstimates",
  resolver: ({ use }) => ({
    expenditureEstimateId: () =>
      use(expenditureEstimates)
        .create()
        .then((estimate) => estimate.id),
    weeklyReviewId: () =>
      use(weeklyReviews)
        .create()
        .then((review) => review.id),
    deviationDirection: "zero" as const,
  }),
});

const reviewedDailyGuides = defineFactory({
  schema,
  table: "reviewedDailyGuides",
  resolver: ({ use }) => ({
    dailyGuideId: () =>
      use(dailyGuides)
        .create()
        .then((guide) => guide.id),
    mainReason: "expenditure_change" as const,
  }),
});

const subscriptionReceipts = defineFactory({
  schema,
  table: "subscriptionReceipts",
  resolver: () => ({
    id: generateRecordId(),
    receivedAt: new Date("2026-10-01T00:00:00Z"),
  }),
});

const subscriptions = defineFactory({
  schema,
  table: "subscriptions",
  resolver: () => ({ id: generateRecordId() }),
});

const appStoreSubscriptions = defineFactory({
  schema,
  table: "appStoreSubscriptions",
  resolver: ({ use }) => ({
    subscriptionId: () =>
      use(subscriptions)
        .create()
        .then((subscription) => subscription.id),
    environment: "production" as const,
    appStoreOriginalTransactionId: generateRecordId(),
  }),
});

const subscriptionTransactions = defineFactory({
  schema,
  table: "subscriptionTransactions",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    subscriptionId: () =>
      use(appStoreSubscriptions)
        .create()
        .then((subscription) => subscription.subscriptionId),
    subscriptionReceiptId: () =>
      use(subscriptionReceipts)
        .create()
        .then((receipt) => receipt.id),
    transactionReason: "purchase" as const,
    purchasedAt: new Date("2026-10-01T00:00:00Z"),
    expiresAt: new Date("2026-11-01T00:00:00Z"),
  }),
});

const appStoreSubscriptionTransactions = defineFactory({
  schema,
  table: "appStoreSubscriptionTransactions",
  resolver: ({ use }) => ({
    subscriptionTransactionId: () =>
      use(subscriptionTransactions)
        .create()
        .then((transaction) => transaction.id),
    appStoreTransactionId: generateRecordId(),
    appStoreProductId: "app.nu_tori.subscription.monthly",
  }),
});

const subscriptionTransactionRevocations = defineFactory({
  schema,
  table: "subscriptionTransactionRevocations",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    subscriptionTransactionId: () =>
      use(subscriptionTransactions)
        .create()
        .then((transaction) => transaction.id),
    subscriptionReceiptId: () =>
      use(subscriptionReceipts)
        .create()
        .then((receipt) => receipt.id),
    revokedAt: new Date("2026-10-10T00:00:00Z"),
  }),
});

const subscriptionTransactionRevocationReversals = defineFactory({
  schema,
  table: "subscriptionTransactionRevocationReversals",
  resolver: ({ use }) => ({
    subscriptionTransactionRevocationId: () =>
      use(subscriptionTransactionRevocations)
        .create()
        .then((revocation) => revocation.id),
    subscriptionReceiptId: () =>
      use(subscriptionReceipts)
        .create()
        .then((receipt) => receipt.id),
    reversedAt: new Date("2026-10-11T00:00:00Z"),
  }),
});

const subscriptionBillingFailures = defineFactory({
  schema,
  table: "subscriptionBillingFailures",
  resolver: ({ use }) => ({
    id: generateRecordId(),
    subscriptionTransactionId: () =>
      use(subscriptionTransactions)
        .create()
        .then((transaction) => transaction.id),
    subscriptionReceiptId: () =>
      use(subscriptionReceipts)
        .create()
        .then((receipt) => receipt.id),
    failedAt: new Date("2026-11-01T00:00:00Z"),
  }),
});

const subscriptionGracePeriods = defineFactory({
  schema,
  table: "subscriptionGracePeriods",
  resolver: ({ use }) => ({
    subscriptionBillingFailureId: () =>
      use(subscriptionBillingFailures)
        .create()
        .then((failure) => failure.id),
    gracePeriodExpiresAt: new Date("2026-11-17T00:00:00Z"),
  }),
});

const freeTrialExclusions = defineFactory({
  schema,
  table: "freeTrialExclusions",
  resolver: ({ use }) => ({
    firstSignInId: () =>
      use(firstSignIns)
        .create()
        .then((firstSignIn) => firstSignIn.id),
  }),
});

// 置き場のテストで行を作る。create() は Promise を返すので、テストで await する。transactionSync の中では使わない
export const durableObjectFactory = composeFactory({
  firstSignIns,
  syncRequestLogs,
  syncPushLogs,
  syncPluginRequestLogs,
  syncWriteReceipts,
  syncWriteRejections,
  recordChanges,
  syncWriteRecordChanges,
  weightRecords,
  importedWeightRecords,
  importedBodyFatPercentages,
  weightRecordDeletions,
  weightRecordWeightCorrections,
  weightRecordMeasuredAtCorrections,
  accountSettings,
  meals,
  sentTexts,
  sentTextMeals,
  estimationSchedules,
  mealEstimationSchedules,
  estimationDeferrals,
  estimations,
  sentTextClassifications,
  replyRequests,
  classificationReplyRequests,
  replyRequestHalts,
  replyGenerations,
  replyGenerationAbandonments,
  aiUtterances,
  goals,
  weightChangeGoals,
  goalClosures,
  expenditureEstimates,
  initialExpenditureEstimates,
  dailyGuides,
  dailyGuideLimitHits,
  goalAchievements,
  goalDeadlineConfirmations,
  goalRests,
  goalRestEndings,
  postDeadlineMaintenanceGoals,
  weeklyReviews,
  deferredWeeklyReviews,
  reviewedExpenditureEstimates,
  reviewedDailyGuides,
  subscriptionReceipts,
  subscriptions,
  appStoreSubscriptions,
  subscriptionTransactions,
  appStoreSubscriptionTransactions,
  subscriptionTransactionRevocations,
  subscriptionTransactionRevocationReversals,
  subscriptionBillingFailures,
  subscriptionGracePeriods,
  freeTrialExclusions,
});
