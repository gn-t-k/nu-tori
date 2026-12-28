import { foreignKey, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { mealCorrectionTypes } from "../domain/meal-correction";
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

const aiUtteranceMealCorrections = sqliteTable(
  "ai_utterance_meal_corrections",
  {
    aiUtteranceId: text("ai_utterance_id")
      .$type<RecordId>()
      .notNull()
      .references(() => aiUtterances.replyGenerationId),
    positionInUtterance: integer("position_in_utterance").notNull(),
    correctionType: text("correction_type", { enum: mealCorrectionTypes }).notNull(),
    targetId: text("target_id").$type<RecordId>().notNull(),
    targetName: text("target_name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.aiUtteranceId, table.positionInUtterance] })],
);

const aiUtteranceMealCorrectionQuantities = sqliteTable(
  "ai_utterance_meal_correction_quantities",
  {
    aiUtteranceId: text("ai_utterance_id").$type<RecordId>().notNull(),
    positionInUtterance: integer("position_in_utterance").notNull(),
    unit: text("unit").notNull(),
    fromQuantity: real("from_quantity").notNull(),
    toQuantity: real("to_quantity").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.positionInUtterance] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.positionInUtterance],
      foreignColumns: [
        aiUtteranceMealCorrections.aiUtteranceId,
        aiUtteranceMealCorrections.positionInUtterance,
      ],
    }),
  ],
);

const aiUtteranceMealCorrectionNames = sqliteTable(
  "ai_utterance_meal_correction_names",
  {
    aiUtteranceId: text("ai_utterance_id").$type<RecordId>().notNull(),
    positionInUtterance: integer("position_in_utterance").notNull(),
    toName: text("to_name").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.positionInUtterance] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.positionInUtterance],
      foreignColumns: [
        aiUtteranceMealCorrections.aiUtteranceId,
        aiUtteranceMealCorrections.positionInUtterance,
      ],
    }),
  ],
);

export const aiUtteranceTables = {
  aiUtterances,
  aiUtteranceMeals,
  aiUtteranceMealCorrections,
  aiUtteranceMealCorrectionQuantities,
  aiUtteranceMealCorrectionNames,
};
