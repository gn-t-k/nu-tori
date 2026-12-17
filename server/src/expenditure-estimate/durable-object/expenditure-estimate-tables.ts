import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { weeklyReviewTables } from "../../weekly-review/durable-object/weekly-review-tables";
import {
  expenditureDeviationDirections,
  initialExpenditureSources,
} from "../domain/expenditure-estimate";

const expenditureEstimates = sqliteTable("expenditure_estimates", {
  id: text("id").$type<RecordId>().primaryKey(),
  effectiveOn: text("effective_on").notNull(),
  expenditureKcal: integer("expenditure_kcal").notNull(),
  estimatedAt: integer("estimated_at", { mode: "timestamp_ms" }).notNull(),
});

const initialExpenditureEstimates = sqliteTable("initial_expenditure_estimates", {
  expenditureEstimateId: text("expenditure_estimate_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => expenditureEstimates.id),
  source: text("source", { enum: initialExpenditureSources }).notNull(),
});

// ずれの向きは書き残すだけで、推定の更新には使わない（#613）
const reviewedExpenditureEstimates = sqliteTable(
  "reviewed_expenditure_estimates",
  {
    expenditureEstimateId: text("expenditure_estimate_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => expenditureEstimates.id),
    weeklyReviewId: text("weekly_review_id")
      .$type<RecordId>()
      .notNull()
      .references(() => weeklyReviewTables.weeklyReviews.id),
    deviationDirection: text("deviation_direction", {
      enum: expenditureDeviationDirections,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("reviewed_expenditure_estimates_weekly_review_id").on(table.weeklyReviewId),
  ],
);

// どの表も書き足すだけ（#523・#613）
export const expenditureEstimateTables = {
  expenditureEstimates,
  initialExpenditureEstimates,
  reviewedExpenditureEstimates,
};
