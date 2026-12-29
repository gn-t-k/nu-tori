import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { missingMealAnswers } from "../domain/missing-meal-question";

const missingMealQuestions = sqliteTable("missing_meal_questions", {
  id: text("id").$type<RecordId>().primaryKey(),
  slot: text("slot", { enum: ["朝", "昼", "夜"] })
    .notNull()
    .unique(),
  askedOn: text("asked_on").notNull(),
  missingDayCount: integer("missing_day_count").notNull(),
});

const missingMealQuestionAnswers = sqliteTable("missing_meal_question_answers", {
  questionId: text("question_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => missingMealQuestions.id),
  answer: text("answer", { enum: missingMealAnswers }).notNull(),
  answeredAt: integer("answered_at", { mode: "timestamp_ms" }).notNull(),
});

export const missingMealQuestionTables = { missingMealQuestions, missingMealQuestionAnswers };
