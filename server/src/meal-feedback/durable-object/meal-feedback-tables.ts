import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { mealTables } from "../../meal/durable-object/meal-tables";

const mealFeedbackDecisions = sqliteTable(
  "meal_feedback_decisions",
  {
    mealId: text("meal_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => mealTables.meals.id, { onDelete: "cascade" }),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("meal_feedback_decisions_decided_at").on(table.decidedAt)],
);

const mealFeedbackTopics = sqliteTable("meal_feedback_topics", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealFeedbackDecisions.mealId, { onDelete: "cascade" }),
  topic: text("topic", {
    enum: [
      "little_energy_left",
      "energy_over_guide",
      "fat_near_guide",
      "protein_short_for_days",
      "protein_rich_meal",
      "interest",
      "persistent_imbalance",
      "day_summary",
      "remaining_energy",
      "previous_meal_comparison",
      "energy_breakdown",
    ],
  }).notNull(),
});

const mealFeedbackTopicNutrients = sqliteTable("meal_feedback_topic_nutrients", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealFeedbackTopics.mealId, { onDelete: "cascade" }),
  nutrient: text("nutrient", { enum: ["protein", "fat", "carbohydrate"] }).notNull(),
});

const mealFeedbackSuggestions = sqliteTable("meal_feedback_suggestions", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealFeedbackTopics.mealId, { onDelete: "cascade" }),
  reason: text("reason", {
    enum: [
      "little_remaining",
      "much_remaining",
      "low_protein",
      "high_protein",
      "low_fat",
      "high_fat",
      "low_carbohydrate",
      "high_carbohydrate",
    ],
  }).notNull(),
});

const mealFeedbacks = sqliteTable("meal_feedbacks", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealFeedbackTopics.mealId, { onDelete: "cascade" }),
  body: text("body").notNull(),
  writtenAt: integer("written_at", { mode: "timestamp_ms" }).notNull(),
});

const mealFeedbackCalls = sqliteTable(
  "meal_feedback_calls",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("meal_feedback_calls_started_at").on(table.startedAt)],
);

const mealFeedbackSettingQuestions = sqliteTable("meal_feedback_setting_questions", {
  mealId: text("meal_id").$type<RecordId>().primaryKey(),
  askedAt: integer("asked_at", { mode: "timestamp_ms" }).notNull(),
});

export const mealFeedbackTables = {
  mealFeedbackDecisions,
  mealFeedbackTopics,
  mealFeedbackTopicNutrients,
  mealFeedbackSuggestions,
  mealFeedbacks,
  mealFeedbackCalls,
  mealFeedbackSettingQuestions,
};
