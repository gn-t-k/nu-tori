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

// 推定で作った材料も写した材料もここに置き、作られた経路は経路の表に持つ（#1267）
// 0016 で作り直した（0007・0014 に続く「足すだけ」の例外）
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

// 経路の表は、当てた推定と写した料理も外部キーで指す。当てていない推定の材料と、写していない料理の写した材料を DB が止めるため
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

// 写したときの量の出どころはここに持つ。推定の材料ではいつも estimated なので、材料の表に置くと推定の材料の corrected が書けてしまう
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
    // 写す元は消えても写しが残るので、外部キーにしない
    sourceIngredientId: text("source_ingredient_id").$type<RecordId>().notNull(),
    quantitySource: text("quantity_source", { enum: ["estimated", "corrected"] }).notNull(),
  },
  (table) => [index("copied_ingredients_dish_id").on(table.dishId)],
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

export const ingredientTables = {
  ingredients,
  estimatedIngredients,
  copiedIngredients,
  foodCompositionIngredients,
  nutritionLabelIngredients,
  ingredientNutrients,
  ingredientQuantityCorrections,
  ingredientDeletions,
};
