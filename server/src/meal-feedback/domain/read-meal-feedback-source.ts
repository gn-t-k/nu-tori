import { findDailyGuideForDay } from "../../daily-guide/domain/find-daily-guide-for-day";
import { readDaySituationSource } from "../../day-situation/domain";
import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeGoalDirection } from "../../goal/domain/compute-goal-direction";
import type { GoalDirection } from "../../goal/domain/goal-direction";
import type { Meal } from "../../meal/domain/meal";
import type { MealFeedbackSource } from "./meal-feedback-source";

export const readMealFeedbackSource = (
  stores: Parameters<typeof readDaySituationSource>[0] &
    Pick<RecordKindStores, "mealFeedback" | "personalNote">,
  { id: mealId, eatenAt, eatenAtUtcOffsetSeconds }: Meal,
  now: Date,
): MealFeedbackSource => ({
  mealId,
  day: readDaySituationSource(
    stores,
    { at: eatenAt, utcOffsetSeconds: eatenAtUtcOffsetSeconds },
    now,
  ),
  goalDirection: findGoalDirection(stores, computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds)),
  previousFeedbacks: stores.mealFeedback
    .findDecidedSince(new Date(now.getTime() - previousFeedbackDays * millisecondsPerDay))
    .map(({ decidedAt, ...feedback }) => ({
      ...feedback,
      calendarDay: computeCalendarDay(decidedAt, eatenAtUtcOffsetSeconds),
    })),
  callCountInLastDay: stores.mealFeedback.countCallsAfter(
    new Date(now.getTime() - millisecondsPerDay),
  ),
  personalNotes: stores.personalNote.findAll().map(({ body }) => body),
});

const previousFeedbackDays = 16;

const findGoalDirection = (
  stores: Pick<RecordKindStores, "goal">,
  calendarDay: string,
): GoalDirection | undefined => {
  const goal = findDailyGuideForDay(
    calendarDay,
    stores.goal.findAll().map((candidate) => ({
      ...candidate,
      endedOn: candidate.closure?.endedOn,
    })),
    [],
  )?.goal;
  return goal === undefined ? undefined : computeGoalDirection(goal);
};
