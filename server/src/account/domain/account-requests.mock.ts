import { R } from "@praha/byethrow";
import { vi } from "vitest";
import { computeMaintenancePlan } from "../../goal/domain/compute-maintenance-plan";
import { evaluateCustomTargetWeight } from "../../goal/domain/evaluate-custom-target-weight";
import type { GoalSetupRequestRejectedError } from "../../goal/domain/goal-setup-request-rejected-error";
import { generateRecordId } from "../../domain/record-id";
import type { PluginToday } from "../../plugin/domain/read-plugin-today";
import { accountRequests } from "./account-requests";

export const mockAccountRequestsOk = (overrides?: Partial<Answers>) => {
  const answers = { ...defaultAnswers(), ...overrides };
  return spyOnAccountRequests(answers.usageEvents, {
    previewGoalSetup: R.succeed(answers.goalSetupPreview),
    proposeGoals: R.succeed(answers.goalProposals),
    assessCustomTargetWeight: R.succeed(answers.customTargetWeightAssessment),
    decideGoal: R.succeed(answers.goalDecision),
    offerGoalEase: R.succeed(answers.goalEaseOptions),
    startGoalRest: R.succeed({ status: "recalculated", options: answers.goalEaseOptions }),
    endGoalRest: R.succeed(answers.restedGoal),
  });
};

export const mockAccountRequestsError = (
  error: GoalSetupRequestRejectedError,
  overrides?: Partial<Pick<Answers, "usageEvents">>,
) =>
  spyOnAccountRequests(overrides?.usageEvents ?? defaultAnswers().usageEvents, {
    previewGoalSetup: R.fail(error),
    proposeGoals: R.fail(error),
    assessCustomTargetWeight: R.fail(error),
    decideGoal: R.fail(error),
    offerGoalEase: R.fail(error),
    startGoalRest: R.fail(error),
    endGoalRest: R.fail(error),
  });

type AnswerableUsageEvents = Awaited<
  ReturnType<typeof accountRequests.receiveMealPhoto>
>["usageEvents"];

type GoalSetupResults = {
  [
    Name in
      | "previewGoalSetup"
      | "proposeGoals"
      | "assessCustomTargetWeight"
      | "decideGoal"
      | "offerGoalEase"
      | "startGoalRest"
      | "endGoalRest"
  ]: ReturnType<(typeof accountRequests)[Name]>["result"];
};

type Answers = {
  usageEvents: AnswerableUsageEvents;
  goalSetupPreview: R.InferSuccess<GoalSetupResults["previewGoalSetup"]>;
  goalProposals: R.InferSuccess<GoalSetupResults["proposeGoals"]>;
  customTargetWeightAssessment: R.InferSuccess<GoalSetupResults["assessCustomTargetWeight"]>;
  goalDecision: R.InferSuccess<GoalSetupResults["decideGoal"]>;
  goalEaseOptions: R.InferSuccess<GoalSetupResults["offerGoalEase"]>;
  restedGoal: R.InferSuccess<GoalSetupResults["endGoalRest"]>;
};

const defaultAnswers = (): Answers => {
  const startedOn = "2026-10-21";
  const startingWeightTrend = { trendKg: 65, lastWeightRecordedOn: "2026-10-20" };
  const expenditure = { source: "back_calculated", kcal: 2200 } as const;
  const goalProposals = {
    startedOn,
    startingWeightTrend,
    expenditure,
    plan: {
      direction: "maintain",
      maintenance: computeMaintenancePlan({
        expenditureKcal: expenditure.kcal,
        startingWeightTrendKg: startingWeightTrend.trendKg,
      }),
    },
  } as const;
  return {
    usageEvents: [{ name: "meal_photo_receipt_failed", stage: "put_file" }],
    goalSetupPreview: { canBackCalculate: true, canOfferLoseProposals: true },
    goalProposals,
    customTargetWeightAssessment: {
      startedOn,
      evaluation: evaluateCustomTargetWeight({
        direction: "lose",
        expenditureKcal: expenditure.kcal,
        startingWeightTrendKg: startingWeightTrend.trendKg,
        daysFromStartToDeadline: 72,
        targetWeightKg: 63,
      }),
    },
    goalDecision: { status: "recalculated", proposals: goalProposals },
    goalEaseOptions: { startedOn, currentGoal: undefined, rests: [], slowerPace: undefined },
    restedGoal: {
      id: generateRecordId(),
      startedOn,
      startingWeightTrendKg: startingWeightTrend.trendKg,
      targetWeightKg: 63,
      decidedAt: new Date("2026-10-21T00:00:00Z"),
      timeZone: "Asia/Tokyo",
      weightChange: { deadlineOn: "2026-12-31", pacePlan: "standard" },
      rests: [],
      achievement: undefined,
      deadlineConfirmation: undefined,
      closure: undefined,
    },
  };
};

const pluginToday: PluginToday = {
  timeZone: "Asia/Tokyo",
  calendarDay: "2026-10-21",
  meals: [],
  total: undefined,
  guide: undefined,
  remaining: undefined,
  latestWeight: undefined,
  goal: undefined,
};

const spyOnAccountRequests = (
  usageEvents: AnswerableUsageEvents,
  goalSetupResults: GoalSetupResults,
) => {
  const requestLog = { reviewedWeekCount: 0 };
  return {
    pushSyncWrites: vi
      .spyOn(accountRequests, "pushSyncWrites")
      .mockReturnValue({ result: R.succeed([]), usageEvents, requestLog }),
    recordReadMeal: vi.spyOn(accountRequests, "recordReadMeal").mockResolvedValue({
      result: R.succeed({
        status: "recorded",
        meal: { id: generateRecordId(), eatenAt: new Date(0), dishes: [], total: undefined },
        today: pluginToday,
      }),
      usageEvents,
      requestLog,
    }),
    recordPluginWeight: vi.spyOn(accountRequests, "recordPluginWeight").mockResolvedValue({
      result: R.succeed({
        status: "recorded",
        weightId: generateRecordId(),
        today: pluginToday,
      }),
      usageEvents,
      requestLog,
    }),
    correctPluginWeight: vi.spyOn(accountRequests, "correctPluginWeight").mockResolvedValue({
      result: R.succeed({
        status: "recorded",
        weightId: generateRecordId(),
        today: pluginToday,
      }),
      usageEvents,
      requestLog,
    }),
    deleteReadMeal: vi.spyOn(accountRequests, "deleteReadMeal").mockResolvedValue({
      result: R.succeed({ status: "deleted", today: pluginToday }),
      usageEvents,
      requestLog,
    }),
    proposePluginGoals: vi.spyOn(accountRequests, "proposePluginGoals").mockReturnValue({
      result: R.pipe(
        goalSetupResults.proposeGoals,
        R.map((proposals) => ({ proposals, customTargetWeight: undefined })),
      ),
      usageEvents,
      requestLog,
    }),
    decidePluginGoal: vi.spyOn(accountRequests, "decidePluginGoal").mockResolvedValue({
      result: R.pipe(
        goalSetupResults.decideGoal,
        R.map((decision) => ({ decision, today: pluginToday })),
      ),
      usageEvents,
      requestLog,
    }),
    readToday: vi
      .spyOn(accountRequests, "readToday")
      .mockReturnValue({ result: pluginToday, usageEvents, requestLog }),
    pullSyncChanges: vi.spyOn(accountRequests, "pullSyncChanges").mockReturnValue({
      result: { changes: [], hasMore: false, nextAfterSequence: 0, startedOn: undefined },
      usageEvents,
      requestLog,
    }),
    pullSyncHistory: vi.spyOn(accountRequests, "pullSyncHistory").mockReturnValue({
      result: {
        changes: [],
        nextBeforeSequence: undefined,
        newestSequence: 0,
        completeFrom: undefined,
        startedOn: undefined,
      },
      usageEvents: [],
    }),
    receiveMealPhoto: vi
      .spyOn(accountRequests, "receiveMealPhoto")
      .mockResolvedValue({ result: R.succeed(undefined), usageEvents }),
    previewGoalSetup: vi.spyOn(accountRequests, "previewGoalSetup").mockReturnValue({
      result: goalSetupResults.previewGoalSetup,
      usageEvents,
      requestLog,
    }),
    proposeGoals: vi.spyOn(accountRequests, "proposeGoals").mockReturnValue({
      result: goalSetupResults.proposeGoals,
      usageEvents,
      requestLog,
    }),
    assessCustomTargetWeight: vi
      .spyOn(accountRequests, "assessCustomTargetWeight")
      .mockReturnValue({
        result: goalSetupResults.assessCustomTargetWeight,
        usageEvents,
        requestLog,
      }),
    decideGoal: vi.spyOn(accountRequests, "decideGoal").mockReturnValue({
      result: goalSetupResults.decideGoal,
      usageEvents,
      requestLog,
    }),
    offerGoalEase: vi.spyOn(accountRequests, "offerGoalEase").mockReturnValue({
      result: goalSetupResults.offerGoalEase,
      usageEvents,
      requestLog,
    }),
    startGoalRest: vi.spyOn(accountRequests, "startGoalRest").mockReturnValue({
      result: goalSetupResults.startGoalRest,
      usageEvents,
      requestLog,
    }),
    endGoalRest: vi.spyOn(accountRequests, "endGoalRest").mockReturnValue({
      result: goalSetupResults.endGoalRest,
      usageEvents,
      requestLog,
    }),
    reportSubscriptionTransaction: vi
      .spyOn(accountRequests, "reportSubscriptionTransaction")
      .mockReturnValue({ result: [], usageEvents }),
    receiveAppStoreServerNotification: vi
      .spyOn(accountRequests, "receiveAppStoreServerNotification")
      .mockReturnValue({ result: "duplicate", usageEvents }),
    runAlarm: vi.spyOn(accountRequests, "runAlarm").mockResolvedValue({
      result: {
        error: undefined,
        providerErrors: [],
        classifications: [],
        attempts: [],
        replyAttempts: [],
        mealFeedbacks: [],
        nextAlarmAt: undefined,
      },
      usageEvents,
    }),
  };
};
