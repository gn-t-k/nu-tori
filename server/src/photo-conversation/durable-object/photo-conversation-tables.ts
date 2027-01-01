import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { mealTables } from "../../meal/durable-object/meal-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";

const unclassifiedPhotoMeals = sqliteTable("unclassified_photo_meals", {
  mealId: text("meal_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => mealTables.meals.id, { onDelete: "cascade" }),
});

const photoConversationMeals = sqliteTable(
  "photo_conversation_meals",
  {
    mealId: text("meal_id").$type<RecordId>().primaryKey(),
    sentTextId: text("sent_text_id")
      .$type<RecordId>()
      .notNull()
      .references(() => sentTextTables.sentTexts.id),
    eatenAt: integer("eaten_at", { mode: "timestamp_ms" }).notNull(),
    eatenAtUtcOffsetSeconds: integer("eaten_at_utc_offset_seconds").notNull(),
    entryMethod: text("entry_method", { enum: ["captured", "picked"] }).notNull(),
    classifiedAt: integer("classified_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("photo_conversation_meals_sent_text_id").on(table.sentTextId)],
);

const conversationPhotos = sqliteTable(
  "conversation_photos",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    mealId: text("meal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => photoConversationMeals.mealId),
    positionInMeal: integer("position_in_meal").notNull(),
  },
  (table) => [uniqueIndex("conversation_photos_position").on(table.mealId, table.positionInMeal)],
);

export const photoConversationTables = {
  unclassifiedPhotoMeals,
  photoConversationMeals,
  conversationPhotos,
};
