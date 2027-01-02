import { R } from "@praha/byethrow";
import { isSameDailyGuideAmounts } from "../../daily-guide/domain/is-same-daily-guide-amounts";
import type { DailyGuideAmounts } from "../../daily-guide/domain/daily-guide-amounts";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { Goal } from "./goal";
import { type GoalEaseOptions, offerGoalEase } from "./goal-ease";
import type { GoalRestLength } from "./goal-rest";
import type { GoalSetupRequestRejectedError } from "./goal-setup-request-rejected-error";

export type GoalRestStartRequest = {
  timeZone: string;
  requestId: string;
  startedOn: string;
  days: GoalRestLength;
  shown: { deadlineOn: string; dailyGuide: DailyGuideAmounts };
};

export type GoalRestStart =
  | { status: "decided"; goal: Goal }
  | { status: "recalculated"; options: GoalEaseOptions };

export const startGoalRest = (
  writeRecordChanges: RecordChangeWriter,
  stores: Parameters<typeof offerGoalEase>[0],
  request: GoalRestStartRequest,
  now: Date,
): GoalRestStartResult =>
  writeRecordChanges(({ addChange }): GoalRestStartResult => {
    const restedGoal = stores.goal.findByRestRequest(request.requestId);
    if (restedGoal !== undefined) {
      return R.succeed({ answer: { status: "decided", goal: restedGoal }, usageEvents: [] });
    }
    return R.pipe(
      offerGoalEase(stores, request, now),
      R.map((options): R.InferSuccess<GoalRestStartResult> => {
        const currentGoal = stores.goal.findCurrent();
        const chosen = findShownRest(options, request);
        if (
          currentGoal === undefined ||
          options.currentGoal === undefined ||
          chosen === undefined
        ) {
          return { answer: { status: "recalculated", options }, usageEvents: [] };
        }
        const id = generateRecordId();
        stores.goal.insertRest({
          id,
          requestId: request.requestId,
          goalId: currentGoal.id,
          startedOn: options.startedOn,
          days: chosen.days,
          dailyGuide: chosen.dailyGuide,
          decidedAt: now,
          timeZone: request.timeZone,
        });
        addChange({ recordType: "goal", recordId: currentGoal.id });
        return {
          answer: { status: "decided", goal: getGoalOfRest(stores, id) },
          usageEvents: [
            {
              name: "goal_rest_started",
              direction: options.currentGoal.direction,
              days: chosen.days,
            },
          ],
        };
      }),
    );
  });

type GoalRestStartResult = R.Result<
  { answer: GoalRestStart; usageEvents: UsageEvent[] },
  GoalSetupRequestRejectedError
>;

const findShownRest = (
  { startedOn, rests }: GoalEaseOptions,
  request: GoalRestStartRequest,
): GoalEaseOptions["rests"][number] | undefined =>
  startedOn === request.startedOn
    ? rests.find(
        ({ days, deadlineOn, dailyGuide }) =>
          days === request.days &&
          deadlineOn === request.shown.deadlineOn &&
          isSameDailyGuideAmounts(dailyGuide, request.shown.dailyGuide),
      )
    : undefined;

const getGoalOfRest = (stores: Pick<RecordKindStores, "goal">, restId: RecordId): Goal => {
  const goal = stores.goal.findByRest(restId);
  if (goal === undefined) {
    throw new Error("書いた休みの目標が読めない");
  }
  return goal;
};
