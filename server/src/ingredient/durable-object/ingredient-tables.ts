import {
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";

const ingredients = sqliteTable(
  "ingredients",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    dishId: text("dish_id").$type<RecordId>().notNull(),
    estimationId: text("estimation_id").notNull(),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    unit: text("unit").notNull(),
    edibleGramsPerUnit: real("edible_grams_per_unit").notNull(),
    positionInDish: integer("position_in_dish").notNull(),
  },
  (table) => [
    index("ingredients_application").on(table.dishId, table.estimationId, table.positionInDish),
    foreignKey({
      columns: [table.dishId, table.estimationId],
      foreignColumns: [
        dishTables.dishEstimationApplications.dishId,
        dishTables.dishEstimationApplications.estimationId,
      ],
    }),
  ],
);

const foodCompositionIngredients = sqliteTable("food_composition_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  // 先頭の 0 を落とさないよう TEXT で持つ
  foodNumber: text("food_number").notNull(),
});

const nutritionLabelIngredients = sqliteTable("nutrition_label_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  labelBasisGrams: real("label_basis_grams").notNull(),
});

const ingredientNutrients = sqliteTable(
  "ingredient_nutrients",
  {
    id: text("id").primaryKey(),
    ingredientId: text("ingredient_id")
      .$type<RecordId>()
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    nutrient: text("nutrient").notNull(),
    amountPerBasis: real("amount_per_basis").notNull(),
  },
  (table) => [uniqueIndex("ingredient_nutrients_nutrient").on(table.ingredientId, table.nutrient)],
);

const ingredientQuantityCorrections = sqliteTable("ingredient_quantity_corrections", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  quantity: real("quantity").notNull(),
});

const ingredientDeletions = sqliteTable("ingredient_deletions", {
  ingredientId: text("ingredient_id").$type<RecordId>().primaryKey(),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

// いつもの料理から写した材料（#1254 の Schema changes）。推定との組を持たないので ingredients に入れない
const copiedIngredients = sqliteTable(
  "copied_ingredients",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishTables.dishCopies.dishId, { onDelete: "cascade" }),
    sourceIngredientId: text("source_ingredient_id").$type<RecordId>().notNull(),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    quantitySource: text("quantity_source", { enum: ["estimated", "corrected"] }).notNull(),
    unit: text("unit").notNull(),
    edibleGramsPerUnit: real("edible_grams_per_unit").notNull(),
    positionInDish: integer("position_in_dish").notNull(),
  },
  (table) => [index("copied_ingredients_dish_id").on(table.dishId, table.positionInDish)],
);

const foodCompositionCopiedIngredients = sqliteTable("food_composition_copied_ingredients", {
  copiedIngredientId: text("copied_ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => copiedIngredients.id, { onDelete: "cascade" }),
  foodNumber: text("food_number").notNull(),
});

const nutritionLabelCopiedIngredients = sqliteTable("nutrition_label_copied_ingredients", {
  copiedIngredientId: text("copied_ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => copiedIngredients.id, { onDelete: "cascade" }),
  labelBasisGrams: real("label_basis_grams").notNull(),
});

const copiedIngredientNutrients = sqliteTable(
  "copied_ingredient_nutrients",
  {
    id: text("id").primaryKey(),
    copiedIngredientId: text("copied_ingredient_id")
      .$type<RecordId>()
      .notNull()
      .references(() => copiedIngredients.id, { onDelete: "cascade" }),
    nutrient: text("nutrient").notNull(),
    amountPerBasis: real("amount_per_basis").notNull(),
  },
  (table) => [
    uniqueIndex("copied_ingredient_nutrients_nutrient").on(
      table.copiedIngredientId,
      table.nutrient,
    ),
  ],
);

export const ingredientTables = {
  ingredients,
  foodCompositionIngredients,
  nutritionLabelIngredients,
  ingredientNutrients,
  ingredientQuantityCorrections,
  ingredientDeletions,
  copiedIngredients,
  foodCompositionCopiedIngredients,
  nutritionLabelCopiedIngredients,
  copiedIngredientNutrients,
};
