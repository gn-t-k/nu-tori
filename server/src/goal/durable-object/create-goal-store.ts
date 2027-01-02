import { asc, desc, eq, isNull } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { alias } from "drizzle-orm/sqlite-core";
import { addDays } from "../../domain/add-days";
import type { RecordId } from "../../domain/record-id";
import { applyGoalRests } from "../domain/apply-goal-rests";
import type { Goal } from "../domain/goal";
import type { GoalRest } from "../domain/goal-rest";
import type { GoalStore } from "../domain/goal-store";
import { goalTables } from "./goal-tables";

const {
  goals,
  weightChangeGoals,
  goalClosures,
  goalDecisionReceipts,
  goalAchievements,
  goalDeadlineConfirmations,
  goalRests,
  goalRestEndings,
  postDeadlineMaintenanceGoals,
} = goalTables;
const nextGoals = alias(goals, "next_goals");

export const createGoalStore = (db: DrizzleSqliteDODatabase): GoalStore => {
  const findScheduledRests = (goalId: RecordId): GoalRest[] =>
    db
      .select({ rest: goalRests, endedOn: goalRestEndings.endedOn })
      .from(goalRests)
      .leftJoin(goalRestEndings, eq(goalRestEndings.goalRestId, goalRests.id))
      .where(eq(goalRests.goalId, goalId))
      .orderBy(asc(goalRests.startedOn), asc(goalRests.decidedAt))
      .all()
      .map(({ rest, endedOn }) => ({
        id: rest.id,
        startedOn: rest.startedOn,
        resumesOn: endedOn ?? addDays(rest.startedOn, rest.days),
        dailyGuide: {
          energyKcal: rest.energyKcal,
          proteinG: rest.proteinG,
          fatG: rest.fatG,
          carbohydrateG: rest.carbohydrateG,
        },
      }));
  const find = (id: RecordId): Goal | undefined => {
    const row = db
      .select({
        goal: goals,
        weightChange: {
          deadlineOn: weightChangeGoals.deadlineOn,
          pacePlan: weightChangeGoals.pacePlan,
        },
        achievement: {
          achievedOn: goalAchievements.achievedOn,
          judgedAt: goalAchievements.judgedAt,
          timeZone: goalAchievements.timeZone,
        },
        deadlineConfirmation: {
          deadlineWeightTrendKg: goalDeadlineConfirmations.deadlineWeightTrendKg,
          confirmedAt: goalDeadlineConfirmations.confirmedAt,
          timeZone: goalDeadlineConfirmations.timeZone,
        },
        closure: { endedOn: nextGoals.startedOn, nextGoalId: nextGoals.id },
        nextPostDeadlineMaintenanceGoalId: postDeadlineMaintenanceGoals.goalId,
      })
      .from(goals)
      .leftJoin(weightChangeGoals, eq(weightChangeGoals.goalId, goals.id))
      .leftJoin(goalClosures, eq(goalClosures.goalId, goals.id))
      .leftJoin(nextGoals, eq(nextGoals.id, goalClosures.nextGoalId))
      .leftJoin(goalAchievements, eq(goalAchievements.goalId, goals.id))
      .leftJoin(goalDeadlineConfirmations, eq(goalDeadlineConfirmations.goalId, goals.id))
      .leftJoin(
        postDeadlineMaintenanceGoals,
        eq(postDeadlineMaintenanceGoals.goalId, goalClosures.nextGoalId),
      )
      .where(eq(goals.id, id))
      .get();
    if (row === undefined) {
      return undefined;
    }
    const rested =
      row.weightChange === null
        ? undefined
        : applyGoalRests({
            decidedDeadlineOn: row.weightChange.deadlineOn,
            rests: findScheduledRests(id),
            endedOn: row.closure?.endedOn,
          });
    return {
      ...row.goal,
      weightChange:
        row.weightChange === null || rested === undefined
          ? undefined
          : { ...row.weightChange, deadlineOn: rested.deadlineOn },
      rests: rested?.rests ?? [],
      achievement: row.achievement ?? undefined,
      deadlineConfirmation: row.deadlineConfirmation ?? undefined,
      closure:
        row.closure === null
          ? undefined
          : {
              ...row.closure,
              endReason:
                row.nextPostDeadlineMaintenanceGoalId === null
                  ? "switched"
                  : "moved_to_maintenance",
            },
    };
  };
  return {
    find,
    findAll: () =>
      db
        .select({ id: goals.id })
        .from(goals)
        .all()
        .flatMap(({ id }) => find(id) ?? []),
    findCurrent: () => {
      const current = db
        .select({ id: goals.id })
        .from(goals)
        .leftJoin(goalClosures, eq(goalClosures.goalId, goals.id))
        .where(isNull(goalClosures.goalId))
        .orderBy(desc(goals.startedOn), desc(goals.decidedAt))
        .limit(1)
        .get();
      return current === undefined ? undefined : find(current.id);
    },
    findClosedBy: (nextGoalId) => {
      const closure = db
        .select({ goalId: goalClosures.goalId })
        .from(goalClosures)
        .where(eq(goalClosures.nextGoalId, nextGoalId))
        .get();
      return closure === undefined ? undefined : find(closure.goalId);
    },
    findByDecisionRequest: (requestId) => {
      const receipt = db
        .select({ goalId: goalDecisionReceipts.goalId })
        .from(goalDecisionReceipts)
        .where(eq(goalDecisionReceipts.id, requestId))
        .get();
      return receipt === undefined ? undefined : find(receipt.goalId);
    },
    findByRest: (restId) => {
      const rest = db
        .select({ goalId: goalRests.goalId })
        .from(goalRests)
        .where(eq(goalRests.id, restId))
        .get();
      return rest === undefined ? undefined : find(rest.goalId);
    },
    findByRestRequest: (requestId) => {
      const rest = db
        .select({ goalId: goalRests.goalId })
        .from(goalRests)
        .where(eq(goalRests.requestId, requestId))
        .get();
      return rest === undefined ? undefined : find(rest.goalId);
    },
    hasRestEnding: (restId) =>
      db
        .select({ goalRestId: goalRestEndings.goalRestId })
        .from(goalRestEndings)
        .where(eq(goalRestEndings.goalRestId, restId))
        .get() !== undefined,
    insert: ({ weightChange, ...goal }) => {
      db.insert(goals).values(goal).run();
      if (weightChange !== undefined) {
        db.insert(weightChangeGoals)
          .values({ goalId: goal.id, ...weightChange })
          .run();
      }
    },
    insertClosure: (closure) => {
      db.insert(goalClosures).values(closure).run();
    },
    insertDecisionReceipt: ({ requestId, goalId }) => {
      db.insert(goalDecisionReceipts).values({ id: requestId, goalId }).run();
    },
    insertPostDeadlineMaintenance: (goalId) => {
      db.insert(postDeadlineMaintenanceGoals).values({ goalId }).run();
    },
    insertAchievement: (achievement) => {
      db.insert(goalAchievements).values(achievement).run();
    },
    insertDeadlineConfirmation: (confirmation) => {
      db.insert(goalDeadlineConfirmations).values(confirmation).run();
    },
    insertRest: ({ dailyGuide, ...rest }) => {
      db.insert(goalRests)
        .values({ ...rest, ...dailyGuide })
        .run();
    },
    insertRestEnding: (ending) => {
      db.insert(goalRestEndings).values(ending).run();
    },
  };
};
