import {
  type AnySQLiteColumn,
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
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { ingredientTables } from "../../ingredient/durable-object/ingredient-tables";
import { mealTables } from "../../meal/durable-object/meal-tables";

// 名前は作ったときの名前で、書き換えない（#332 の Schema changes）
const dishes = sqliteTable(
  "dishes",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    mealId: text("meal_id")
      .$type<RecordId>()
      .notNull()
      .references(() => mealTables.meals.id),
    name: text("name").notNull(),
    positionInMeal: integer("position_in_meal").notNull(),
  },
  (table) => [index("dishes_meal_id").on(table.mealId, table.positionInMeal)],
);

const dishEstimationApplications = sqliteTable(
  "dish_estimation_applications",
  {
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    estimationId: text("estimation_id")
      .notNull()
      .references(() => estimationTables.estimations.id),
  },
  (table) => [primaryKey({ columns: [table.dishId, table.estimationId] })],
);

const dishEstimatedQuantities = sqliteTable(
  "dish_estimated_quantities",
  {
    dishId: text("dish_id").$type<RecordId>().notNull(),
    estimationId: text("estimation_id").notNull(),
    quantity: real("quantity").notNull(),
    unit: text("unit").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.dishId, table.estimationId] }),
    foreignKey({
      columns: [table.dishId, table.estimationId],
      foreignColumns: [dishEstimationApplications.dishId, dishEstimationApplications.estimationId],
    }).onDelete("cascade"),
  ],
);

const dishNameCorrections = sqliteTable("dish_name_corrections", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  name: text("name").notNull(),
});

const dishQuantityCorrections = sqliteTable("dish_quantity_corrections", {
  syncWriteReceiptId: text("sync_write_receipt_id")
    .primaryKey()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
  quantity: real("quantity").notNull(),
});

const dishQuantityCorrectionIngredients = sqliteTable(
  "dish_quantity_correction_ingredients",
  {
    syncWriteReceiptId: text("sync_write_receipt_id")
      .notNull()
      .references(() => dishQuantityCorrections.syncWriteReceiptId, { onDelete: "cascade" }),
    // 材料の表がこの表の束を指し返すので、型の推論が循環しないよう参照先の型を書く
    ingredientId: text("ingredient_id")
      .$type<RecordId>()
      .notNull()
      .references((): AnySQLiteColumn => ingredientTables.ingredients.id, { onDelete: "cascade" }),
    quantity: real("quantity").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.syncWriteReceiptId, table.ingredientId] }),
    index("dish_quantity_correction_ingredients_ingredient_id").on(table.ingredientId),
  ],
);

const dishEstimationSchedules = sqliteTable(
  "dish_estimation_schedules",
  {
    estimationScheduleId: text("estimation_schedule_id")
      .primaryKey()
      .references(() => estimationTables.estimationSchedules.id),
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
  },
  (table) => [index("dish_estimation_schedules_dish_id").on(table.dishId)],
);

const dishIngredientAdditionSchedules = sqliteTable("dish_ingredient_addition_schedules", {
  estimationScheduleId: text("estimation_schedule_id")
    .primaryKey()
    .references(() => dishEstimationSchedules.estimationScheduleId, { onDelete: "cascade" }),
  name: text("name").notNull(),
  amount: text("amount"),
});

const dishIngredientEdits = sqliteTable(
  "dish_ingredient_edits",
  {
    syncWriteReceiptId: text("sync_write_receipt_id")
      .primaryKey()
      .references(() => syncLedgerTables.syncWriteReceipts.id),
    dishId: text("dish_id")
      .$type<RecordId>()
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    versionIncrement: integer("version_increment").notNull(),
  },
  (table) => [index("dish_ingredient_edits_dish_id").on(table.dishId)],
);

const dishDeletions = sqliteTable("dish_deletions", {
  dishId: text("dish_id").$type<RecordId>().primaryKey(),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

// いつもの料理から写して作った料理（#1254 の Schema changes）。写す元は消えても写しが残るので、外部キーにしない
const dishCopies = sqliteTable("dish_copies", {
  dishId: text("dish_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => dishes.id, { onDelete: "cascade" }),
  sourceDishId: text("source_dish_id").$type<RecordId>().notNull(),
  syncWriteReceiptId: text("sync_write_receipt_id")
    .notNull()
    .references(() => syncLedgerTables.syncWriteReceipts.id),
});

const dishCopyQuantities = sqliteTable("dish_copy_quantities", {
  dishId: text("dish_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => dishCopies.dishId, { onDelete: "cascade" }),
  quantity: real("quantity").notNull(),
  unit: text("unit").notNull(),
  quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
});

// 量と材料を持って作られた料理の、作ったときの量。作った道ごとに表を分けない。いつもの料理から写した分だけ、先にあった dish_copy_quantities が持つ
const dishInitialQuantities = sqliteTable("dish_initial_quantities", {
  dishId: text("dish_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => dishes.id, { onDelete: "cascade" }),
  quantity: real("quantity").notNull(),
  unit: text("unit").notNull(),
  quantitySource: text("quantity_source", { enum: quantitySources }).notNull(),
});

export const dishTables = {
  dishes,
  dishEstimationApplications,
  dishEstimatedQuantities,
  dishNameCorrections,
  dishQuantityCorrections,
  dishQuantityCorrectionIngredients,
  dishEstimationSchedules,
  dishIngredientAdditionSchedules,
  dishIngredientEdits,
  dishDeletions,
  dishCopies,
  dishCopyQuantities,
  dishInitialQuantities,
};
