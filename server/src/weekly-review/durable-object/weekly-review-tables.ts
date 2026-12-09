import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { goalTables } from "../../goal/durable-object/goal-tables";
import { weeklyReviewDeferralReasons } from "../domain/weekly-review";

const weeklyReviews = sqliteTable(
  "weekly_reviews",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    effectiveOn: text("effective_on").notNull(),
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }).notNull(),
    timeZone: text("time_zone").notNull(),
  },
  (table) => [uniqueIndex("weekly_reviews_effective_on").on(table.effectiveOn)],
);

const deferredWeeklyReviews = sqliteTable("deferred_weekly_reviews", {
  weeklyReviewId: text("weekly_review_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => weeklyReviews.id),
  goalId: text("goal_id")
    .$type<RecordId>()
    .notNull()
    .references(() => goalTables.goals.id),
  reason: text("reason", { enum: weeklyReviewDeferralReasons }).notNull(),
});

// どの表も書き足すだけ（#613）
export const weeklyReviewTables = {
  weeklyReviews,
  deferredWeeklyReviews,
};
