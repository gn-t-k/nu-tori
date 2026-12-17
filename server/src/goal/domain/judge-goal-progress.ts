import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { countDaysBetween } from "../../domain/count-days-between";
import type { UsageEvent } from "../../domain/usage-event";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readWeightTrend } from "../../weight-trend/domain/read-weight-trend";
import { findAchievedDay } from "./find-achieved-day";
import type { Goal } from "./goal";
import { roundToTenthKg } from "./round-to-tenth-kg";
import { judgeDeadlineConfirmation } from "./judge-deadline-confirmation";
import { writeGoalAchievement } from "./write-goal-achievement";
import { writeGoalDeadlineConfirmation } from "./write-goal-deadline-confirmation";

export const judgeGoalProgress = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "goal" | "weightRecord">,
  { timeZone, now }: { timeZone: string; now: Date },
): { usageEvents: UsageEvent[] } => {
  if (!isTimeZoneName(timeZone)) {
    return { usageEvents: [] };
  }
  const goals = stores.goal.findAll();
  if (goals.length === 0) {
    return { usageEvents: [] };
  }
  const weightTrend = readWeightTrend(stores.weightRecord);
  const today = computeCalendarDayInTimeZone(now, timeZone);
  const currentGoal = stores.goal.findCurrent();
  const achievedOn =
    currentGoal === undefined || currentGoal.achievement !== undefined
      ? undefined
      : findAchievedDay({ goal: currentGoal, weightTrend });
  const confirmations = goals.flatMap((goal) => {
    const confirmation = judgeDeadlineConfirmation({ goal, today, weightTrend });
    return confirmation === undefined ? [] : [{ goal, ...confirmation }];
  });
  if (achievedOn === undefined && confirmations.length === 0) {
    return { usageEvents: [] };
  }
  writeRecordChanges(({ addChange }) => {
    if (currentGoal !== undefined && achievedOn !== undefined) {
      writeGoalAchievement(stores.goal, addChange, {
        goalId: currentGoal.id,
        achievement: { achievedOn, judgedAt: now, timeZone },
      });
    }
    for (const { goal, deadlineWeightTrendKg } of confirmations) {
      writeGoalDeadlineConfirmation(stores.goal, addChange, {
        goalId: goal.id,
        confirmation: { deadlineWeightTrendKg, confirmedAt: now, timeZone },
      });
    }
  });
  return {
    usageEvents: [
      ...(currentGoal === undefined || achievedOn === undefined
        ? []
        : [toAchievedEvent(currentGoal, achievedOn)]),
      ...confirmations.map(({ goal, deadlineWeightTrendKg }): UsageEvent => ({
        name: "goal_deadline_confirmed",
        // -0.04 kg のような差が -0 にならないよう、0 を足す
        differenceFromTargetKg:
          roundToTenthKg(deadlineWeightTrendKg - goal.targetWeightKg, "round") + 0,
        achieved:
          goal.achievement !== undefined ||
          (goal.id === currentGoal?.id && achievedOn !== undefined),
      })),
    ],
  };
};

const toAchievedEvent = (goal: Goal, achievedOn: string): UsageEvent => {
  if (goal.weightChange === undefined) {
    throw new Error("期限の無い目標を達成した");
  }
  return {
    name: "goal_achieved",
    daysFromStart: countDaysBetween(goal.startedOn, achievedOn),
    daysUntilDeadline: countDaysBetween(achievedOn, goal.weightChange.deadlineOn),
  };
};
