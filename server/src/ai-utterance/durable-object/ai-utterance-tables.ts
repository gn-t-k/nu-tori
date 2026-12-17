import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { replyTables } from "../../reply/durable-object/reply-tables";

const aiUtterances = sqliteTable("ai_utterances", {
  replyGenerationId: text("reply_generation_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => replyTables.replyGenerations.id),
  body: text("body").notNull(),
});

const aiUtteranceMeals = sqliteTable(
  "ai_utterance_meals",
  {
    aiUtteranceId: text("ai_utterance_id")
      .$type<RecordId>()
      .notNull()
      .references(() => aiUtterances.replyGenerationId),
    mealId: text("meal_id").$type<RecordId>().notNull(),
    positionInUtterance: integer("position_in_utterance").notNull(),
  },
  (table) => [primaryKey({ columns: [table.aiUtteranceId, table.mealId] })],
);

export const aiUtteranceTables = {
  aiUtterances,
  aiUtteranceMeals,
};
