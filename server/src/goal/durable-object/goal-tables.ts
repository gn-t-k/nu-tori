import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { pacePlans } from "../domain/goal";
import type { GoalRestLength } from "../domain/goal-rest";

const goals = sqliteTable("goals", {
  id: text("id").$type<RecordId>().primaryKey(),
  startedOn: text("started_on").notNull(),
  startingWeightTrendKg: real("starting_weight_trend_kg").notNull(),
  targetWeightKg: real("target_weight_kg").notNull(),
  decidedAt: integer("decided_at", { mode: "timestamp_ms" }).notNull(),
  timeZone: text("time_zone").notNull(),
});

const weightChangeGoals = sqliteTable("weight_change_goals", {
  goalId: text("goal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => goals.id),
  deadlineOn: text("deadline_on").notNull(),
  pacePlan: text("pace_plan", { enum: pacePlans }).notNull(),
});

const goalClosures = sqliteTable(
  "goal_closures",
  {
    goalId: text("goal_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => goals.id),
    nextGoalId: text("next_goal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => goals.id),
  },
  (table) => [uniqueIndex("goal_closures_next_goal_id").on(table.nextGoalId)],
);

const goalDecisionReceipts = sqliteTable(
  "goal_decision_receipts",
  {
    id: text("id").primaryKey(),
    goalId: text("goal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => goals.id),
  },
  (table) => [uniqueIndex("goal_decision_receipts_goal_id").on(table.goalId)],
);

// 達成した日はスナップショットで持つ（#613）
const goalAchievements = sqliteTable("goal_achievements", {
  goalId: text("goal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => weightChangeGoals.goalId),
  achievedOn: text("achieved_on").notNull(),
  judgedAt: integer("judged_at", { mode: "timestamp_ms" }).notNull(),
  timeZone: text("time_zone").notNull(),
});

// 期限の日の体重の傾向はスナップショットで持つ（#613）
const goalDeadlineConfirmations = sqliteTable("goal_deadline_confirmations", {
  goalId: text("goal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => weightChangeGoals.goalId),
  deadlineWeightTrendKg: real("deadline_weight_trend_kg").notNull(),
  confirmedAt: integer("confirmed_at", { mode: "timestamp_ms" }).notNull(),
  timeZone: text("time_zone").notNull(),
});

const goalRests = sqliteTable(
  "goal_rests",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    requestId: text("request_id").notNull(),
    goalId: text("goal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => weightChangeGoals.goalId),
    startedOn: text("started_on").notNull(),
    days: integer("days").$type<GoalRestLength>().notNull(),
    energyKcal: integer("energy_kcal").notNull(),
    proteinG: integer("protein_g").notNull(),
    fatG: integer("fat_g").notNull(),
    carbohydrateG: integer("carbohydrate_g").notNull(),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }).notNull(),
    timeZone: text("time_zone").notNull(),
  },
  (table) => [
    uniqueIndex("goal_rests_request_id").on(table.requestId),
    index("goal_rests_goal_id").on(table.goalId),
  ],
);

const goalRestEndings = sqliteTable("goal_rest_endings", {
  goalRestId: text("goal_rest_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => goalRests.id),
  endedOn: text("ended_on").notNull(),
  endedAt: integer("ended_at", { mode: "timestamp_ms" }).notNull(),
  timeZone: text("time_zone").notNull(),
});

// 移った時刻は目標の decided_at、前の目標は goal_closures から出す（#613）
const postDeadlineMaintenanceGoals = sqliteTable("post_deadline_maintenance_goals", {
  goalId: text("goal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => goals.id),
});

// どの表も書き足すだけ（#523・#613）
export const goalTables = {
  goals,
  weightChangeGoals,
  goalClosures,
  goalDecisionReceipts,
  goalAchievements,
  goalDeadlineConfirmations,
  goalRests,
  goalRestEndings,
  postDeadlineMaintenanceGoals,
};
