import {
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { quantitySources } from "../../domain/quantity-source";
import type { RecordId } from "../../domain/record-id";
import { shopPublicationColumns } from "../../ingredient/durable-object/shop-publication-columns";
import { mealTables } from "../../meal/durable-object/meal-tables";
import { aiUtteranceTables } from "./ai-utterance-tables";

const correctedDishSnapshots = sqliteTable(
  "corrected_dish_snapshots",
  {
    aiUtteranceId: text("ai_utterance_id")
      .$type<RecordId>()
      .notNull()
      .references(() => aiUtteranceTables.aiUtterances.replyGenerationId),
    dishId: text("dish_id").$type<RecordId>().notNull(),
    mealId: text("meal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => mealTables.meals.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    positionInMeal: integer("position_in_meal").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.dishId] }),
    index("corrected_dish_snapshots_dish_id").on(table.dishId),
    index("corrected_dish_snapshots_meal_id").on(table.mealId),
  ],
);

const snapshotKey = {
  aiUtteranceId: text("ai_utterance_id").$type<RecordId>().notNull(),
  dishId: text("dish_id").$type<RecordId>().notNull(),
};

const correctedDishSnapshotQuantities = sqliteTable(
  "corrected_dish_snapshot_quantities",
  {
    ...snapshotKey,
    quantity: real("quantity").notNull(),
    unit: text("unit").notNull(),
    quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.dishId] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.dishId],
      foreignColumns: [correctedDishSnapshots.aiUtteranceId, correctedDishSnapshots.dishId],
    }).onDelete("cascade"),
  ],
);

const correctedDishSnapshotIngredients = sqliteTable(
  "corrected_dish_snapshot_ingredients",
  {
    ...snapshotKey,
    ingredientId: text("ingredient_id").$type<RecordId>().notNull(),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
    unit: text("unit").notNull(),
    edibleGramsPerUnit: real("edible_grams_per_unit").notNull(),
    positionInDish: integer("position_in_dish").notNull(),
    addedByUser: integer("added_by_user", { mode: "boolean" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId] }),
    index("corrected_dish_snapshot_ingredients_dish_id").on(table.aiUtteranceId, table.dishId),
    foreignKey({
      columns: [table.aiUtteranceId, table.dishId],
      foreignColumns: [correctedDishSnapshots.aiUtteranceId, correctedDishSnapshots.dishId],
    }).onDelete("cascade"),
  ],
);

const ingredientKey = {
  aiUtteranceId: text("ai_utterance_id").$type<RecordId>().notNull(),
  ingredientId: text("ingredient_id").$type<RecordId>().notNull(),
};

const correctedDishSnapshotFoodCompositionIngredients = sqliteTable(
  "corrected_dish_snapshot_food_composition_ingredients",
  { ...ingredientKey, foodNumber: text("food_number").notNull() },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.ingredientId],
      foreignColumns: [
        correctedDishSnapshotIngredients.aiUtteranceId,
        correctedDishSnapshotIngredients.ingredientId,
      ],
    }).onDelete("cascade"),
  ],
);

const correctedDishSnapshotNutritionLabelIngredients = sqliteTable(
  "corrected_dish_snapshot_nutrition_label_ingredients",
  { ...ingredientKey, labelBasisGrams: real("label_basis_grams").notNull() },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.ingredientId],
      foreignColumns: [
        correctedDishSnapshotIngredients.aiUtteranceId,
        correctedDishSnapshotIngredients.ingredientId,
      ],
    }).onDelete("cascade"),
  ],
);

const correctedDishSnapshotEnteredNutrientIngredients = sqliteTable(
  "corrected_dish_snapshot_entered_nutrient_ingredients",
  { ...ingredientKey, basisGrams: real("basis_grams").notNull() },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.ingredientId],
      foreignColumns: [
        correctedDishSnapshotIngredients.aiUtteranceId,
        correctedDishSnapshotIngredients.ingredientId,
      ],
    }).onDelete("cascade"),
  ],
);

const correctedDishSnapshotShopPublishedIngredients = sqliteTable(
  "corrected_dish_snapshot_shop_published_ingredients",
  { ...ingredientKey, ...shopPublicationColumns },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.ingredientId],
      foreignColumns: [
        correctedDishSnapshotIngredients.aiUtteranceId,
        correctedDishSnapshotIngredients.ingredientId,
      ],
    }).onDelete("cascade"),
  ],
);

const correctedDishSnapshotIngredientNutrients = sqliteTable(
  "corrected_dish_snapshot_ingredient_nutrients",
  {
    ...ingredientKey,
    nutrient: text("nutrient").notNull(),
    amountPerBasis: real("amount_per_basis").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.aiUtteranceId, table.ingredientId, table.nutrient] }),
    foreignKey({
      columns: [table.aiUtteranceId, table.ingredientId],
      foreignColumns: [
        correctedDishSnapshotIngredients.aiUtteranceId,
        correctedDishSnapshotIngredients.ingredientId,
      ],
    }).onDelete("cascade"),
  ],
);

export const correctedDishSnapshotTables = {
  correctedDishSnapshots,
  correctedDishSnapshotQuantities,
  correctedDishSnapshotIngredients,
  correctedDishSnapshotFoodCompositionIngredients,
  correctedDishSnapshotNutritionLabelIngredients,
  correctedDishSnapshotEnteredNutrientIngredients,
  correctedDishSnapshotShopPublishedIngredients,
  correctedDishSnapshotIngredientNutrients,
};
