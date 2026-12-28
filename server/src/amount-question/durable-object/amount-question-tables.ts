import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { mealTables } from "../../meal/durable-object/meal-tables";
import { staplePortionNames } from "../domain/staple-portions";

const amountQuestions = sqliteTable(
  "amount_questions",
  {
    mealId: text("meal_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => mealTables.meals.id, { onDelete: "cascade" }),
    ingredientId: text("ingredient_id").$type<RecordId>().notNull(),
    portion: text("portion", { enum: staplePortionNames }).notNull(),
    servingCount: integer("serving_count").notNull(),
    estimatedGrams: real("estimated_grams").notNull(),
    askedAt: integer("asked_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("amount_questions_asked_at").on(table.askedAt)],
);

const amountQuestionAnswers = sqliteTable("amount_question_answers", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => amountQuestions.mealId, { onDelete: "cascade" }),
  grams: real("grams").notNull(),
  answeredAt: integer("answered_at", { mode: "timestamp_ms" }).notNull(),
});

const amountQuestionRememberedNotes = sqliteTable("amount_question_remembered_notes", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => amountQuestionAnswers.mealId, { onDelete: "cascade" }),
  personalNoteId: text("personal_note_id").$type<RecordId>().notNull(),
});

// 食事を消しても残し、同じ日にもう一度聞くことと、覚え直すことを防ぐ
const amountQuestionAsks = sqliteTable("amount_question_asks", {
  askedAt: integer("asked_at", { mode: "timestamp_ms" }).primaryKey(),
});

const amountQuestionRememberedPortions = sqliteTable("amount_question_remembered_portions", {
  portion: text("portion", { enum: staplePortionNames }).primaryKey(),
});

export const amountQuestionTables = {
  amountQuestions,
  amountQuestionAnswers,
  amountQuestionRememberedNotes,
  amountQuestionAsks,
  amountQuestionRememberedPortions,
};
