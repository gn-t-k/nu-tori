import {
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { quantitySources } from "../../domain/quantity-source";
import type { RecordId } from "../../domain/record-id";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { shopPublicationColumns } from "./shop-publication-columns";

const ingredients = sqliteTable(
  "ingredients",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishTables.dishes.id),
    name: text("name").notNull(),
    quantity: real("quantity").notNull(),
    unit: text("unit").notNull(),
    edibleGramsPerUnit: real("edible_grams_per_unit").notNull(),
    positionInDish: integer("position_in_dish").notNull(),
  },
  (table) => [index("ingredients_dish_id").on(table.dishId, table.positionInDish)],
);

const estimatedIngredients = sqliteTable(
  "estimated_ingredients",
  {
    ingredientId: text("ingredient_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    dishId: text("dish_id").$type<RecordId>().notNull(),
    estimationId: text("estimation_id").notNull(),
  },
  (table) => [
    index("estimated_ingredients_application").on(table.dishId, table.estimationId),
    foreignKey({
      columns: [table.dishId, table.estimationId],
      foreignColumns: [
        dishTables.dishEstimationApplications.dishId,
        dishTables.dishEstimationApplications.estimationId,
      ],
    }).onDelete("cascade"),
  ],
);

const copiedIngredients = sqliteTable(
  "copied_ingredients",
  {
    ingredientId: text("ingredient_id")
      .$type<RecordId>()
      .primaryKey()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishTables.dishCopies.dishId, { onDelete: "cascade" }),
    sourceIngredientId: text("source_ingredient_id").$type<RecordId>().notNull(),
    quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
  },
  (table) => [index("copied_ingredients_dish_id").on(table.dishId)],
);

// 料理と一緒に作られた材料。いつもの料理から写した分だけ、先にあった copied_ingredients が持つ
const initialIngredients = sqliteTable("initial_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
});

const addedIngredients = sqliteTable("added_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
});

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

const enteredNutrientIngredients = sqliteTable("entered_nutrient_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  basisGrams: real("basis_grams").notNull(),
});

const shopPublishedIngredients = sqliteTable("shop_published_ingredients", {
  ingredientId: text("ingredient_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => ingredients.id, { onDelete: "cascade" }),
  ...shopPublicationColumns,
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

export const ingredientTables = {
  ingredients,
  estimatedIngredients,
  copiedIngredients,
  initialIngredients,
  addedIngredients,
  foodCompositionIngredients,
  nutritionLabelIngredients,
  enteredNutrientIngredients,
  shopPublishedIngredients,
  ingredientNutrients,
  ingredientQuantityCorrections,
  ingredientDeletions,
};
