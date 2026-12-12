import { and, asc, desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { QuantitySource } from "../../domain/quantity-source";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { findNewestDishEstimationId } from "../../dish/durable-object/find-newest-dish-estimation-id";
import { isNutrientName } from "../../domain/food-composition/nutrient-name";
import { findLatestCorrection } from "../../durable-object/find-latest-correction";
import { removeCorrectionsOfRecord } from "../../durable-object/remove-corrections-of-record";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import type { Ingredient, IngredientNutrientSource } from "../domain/ingredient";
import type { IngredientStore } from "../domain/ingredient-store";
import { ingredientTables } from "./ingredient-tables";

const { dishes, dishQuantityCorrectionIngredients, dishQuantityCorrectionCopiedIngredients } =
  dishTables;
const { syncWriteRecordChanges } = syncLedgerTables;
const {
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
} = ingredientTables;

// 材料の ID は食事の数ほど届きうるので、変数の上限（100）を超えないよう1行ずつ消し・書く
export const createIngredientStore = (db: DrizzleSqliteDODatabase): IngredientStore => ({
  find: (id) => findEstimatedIngredient(db, id) ?? findCopiedIngredient(db, id),
  hasDeletion: (id) =>
    db
      .select({ id: ingredientDeletions.ingredientId })
      .from(ingredientDeletions)
      .where(eq(ingredientDeletions.ingredientId, id))
      .get() !== undefined || isReplaced(db, id),
  isReplaced: (id) => isReplaced(db, id),
  findIdsOfMeal: (mealId) =>
    [
      ...db
        .select({ id: ingredients.id })
        .from(ingredients)
        .innerJoin(dishes, eq(dishes.id, ingredients.dishId))
        .where(eq(dishes.mealId, mealId))
        .all(),
      ...db
        .select({ id: copiedIngredients.id })
        .from(copiedIngredients)
        .innerJoin(dishes, eq(dishes.id, copiedIngredients.dishId))
        .where(eq(dishes.mealId, mealId))
        .all(),
    ].map(({ id }) => id),
  findIdsOfDish: (dishId) =>
    [
      ...db
        .select({ id: ingredients.id })
        .from(ingredients)
        .where(eq(ingredients.dishId, dishId))
        .all(),
      ...findCopiedRowsOfDish(db, dishId),
    ].map(({ id }) => id),
  // 当てた推定があればいちばん新しい推定の材料、無ければ写した材料（#1254 の「今の値の出し方」）
  findCurrentIdsOfDish: (dishId) => {
    const estimationId = findNewestDishEstimationId(db, dishId);
    if (estimationId === undefined) {
      return findCopiedRowsOfDish(db, dishId).map(({ id }) => id);
    }
    return db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(and(eq(ingredients.dishId, dishId), eq(ingredients.estimationId, estimationId)))
      .all()
      .map(({ id }) => id);
  },
  insert: ({ nutrientSource, nutrients, ...ingredient }) => {
    db.insert(ingredients).values(ingredient).run();
    if (nutrientSource.type === "food_composition") {
      db.insert(foodCompositionIngredients)
        .values({ ingredientId: ingredient.id, foodNumber: nutrientSource.foodNumber })
        .run();
    }
    if (nutrientSource.type === "nutrition_label") {
      db.insert(nutritionLabelIngredients)
        .values({ ingredientId: ingredient.id, labelBasisGrams: nutrientSource.labelBasisGrams })
        .run();
    }
    for (const [nutrient, amountPerBasis] of Object.entries(nutrients)) {
      db.insert(ingredientNutrients)
        .values({ id: generateRecordId(), ingredientId: ingredient.id, nutrient, amountPerBasis })
        .run();
    }
  },
  insertCopy: ({ nutrientSource, nutrients, ...ingredient }) => {
    db.insert(copiedIngredients).values(ingredient).run();
    if (nutrientSource.type === "food_composition") {
      db.insert(foodCompositionCopiedIngredients)
        .values({ copiedIngredientId: ingredient.id, foodNumber: nutrientSource.foodNumber })
        .run();
    }
    if (nutrientSource.type === "nutrition_label") {
      db.insert(nutritionLabelCopiedIngredients)
        .values({
          copiedIngredientId: ingredient.id,
          labelBasisGrams: nutrientSource.labelBasisGrams,
        })
        .run();
    }
    for (const [nutrient, amountPerBasis] of Object.entries(nutrients)) {
      db.insert(copiedIngredientNutrients)
        .values({
          id: generateRecordId(),
          copiedIngredientId: ingredient.id,
          nutrient,
          amountPerBasis,
        })
        .run();
    }
  },
  insertQuantityCorrection: (receiptId, quantity) => {
    db.insert(ingredientQuantityCorrections)
      .values({ syncWriteReceiptId: receiptId.value, quantity })
      .run();
  },
  remove: (ids) => {
    for (const id of ids) {
      db.delete(ingredients).where(eq(ingredients.id, id)).run();
      db.delete(copiedIngredients).where(eq(copiedIngredients.id, id)).run();
    }
  },
  removeCorrections: (ids) => {
    for (const id of ids) {
      removeCorrectionsOfRecord(db, ingredientQuantityCorrections, {
        recordType: "ingredient",
        recordId: id,
      });
    }
  },
  insertDeletions: (ids, receiptId) => {
    for (const ingredientId of ids) {
      db.insert(ingredientDeletions)
        .values({ ingredientId, syncWriteReceiptId: receiptId.value })
        .run();
    }
  },
});

const findEstimatedIngredient = (
  db: DrizzleSqliteDODatabase,
  id: RecordId,
): Ingredient | undefined => {
  const found = db
    .select({
      ingredient: ingredients,
      foodNumber: foodCompositionIngredients.foodNumber,
      labelBasisGrams: nutritionLabelIngredients.labelBasisGrams,
    })
    .from(ingredients)
    .leftJoin(
      foodCompositionIngredients,
      eq(foodCompositionIngredients.ingredientId, ingredients.id),
    )
    .leftJoin(nutritionLabelIngredients, eq(nutritionLabelIngredients.ingredientId, ingredients.id))
    .where(eq(ingredients.id, id))
    .get();
  if (found === undefined || !isCurrent(db, found.ingredient)) {
    return undefined;
  }
  const { estimationId: _estimationId, ...ingredient } = found.ingredient;
  return {
    ...ingredient,
    ...findCurrentQuantity(db, found.ingredient, {
      proportions: {
        table: dishQuantityCorrectionIngredients,
        idColumn: dishQuantityCorrectionIngredients.ingredientId,
      },
      uncorrectedSource: "estimated",
    }),
    nutrientSource: toNutrientSource(found),
    nutrients: toNutrients(
      db
        .select({
          nutrient: ingredientNutrients.nutrient,
          amount: ingredientNutrients.amountPerBasis,
        })
        .from(ingredientNutrients)
        .where(eq(ingredientNutrients.ingredientId, id))
        .all(),
    ),
  };
};

// 写した材料は、料理に推定し直しが当たるまで今の材料（#1254 の「今の値の出し方」）
const findCopiedIngredient = (
  db: DrizzleSqliteDODatabase,
  id: RecordId,
): Ingredient | undefined => {
  const found = db
    .select({
      ingredient: copiedIngredients,
      foodNumber: foodCompositionCopiedIngredients.foodNumber,
      labelBasisGrams: nutritionLabelCopiedIngredients.labelBasisGrams,
    })
    .from(copiedIngredients)
    .leftJoin(
      foodCompositionCopiedIngredients,
      eq(foodCompositionCopiedIngredients.copiedIngredientId, copiedIngredients.id),
    )
    .leftJoin(
      nutritionLabelCopiedIngredients,
      eq(nutritionLabelCopiedIngredients.copiedIngredientId, copiedIngredients.id),
    )
    .where(eq(copiedIngredients.id, id))
    .get();
  if (
    found === undefined ||
    findNewestDishEstimationId(db, found.ingredient.dishId) !== undefined
  ) {
    return undefined;
  }
  const { sourceIngredientId: _sourceIngredientId, ...ingredient } = found.ingredient;
  return {
    ...ingredient,
    ...findCurrentQuantity(db, found.ingredient, {
      proportions: {
        table: dishQuantityCorrectionCopiedIngredients,
        idColumn: dishQuantityCorrectionCopiedIngredients.copiedIngredientId,
      },
      uncorrectedSource: found.ingredient.quantitySource,
    }),
    nutrientSource: toNutrientSource(found),
    nutrients: toNutrients(
      db
        .select({
          nutrient: copiedIngredientNutrients.nutrient,
          amount: copiedIngredientNutrients.amountPerBasis,
        })
        .from(copiedIngredientNutrients)
        .where(eq(copiedIngredientNutrients.copiedIngredientId, id))
        .all(),
    ),
  };
};

const findCopiedRowsOfDish = (db: DrizzleSqliteDODatabase, dishId: RecordId) =>
  db
    .select({ id: copiedIngredients.id })
    .from(copiedIngredients)
    .where(eq(copiedIngredients.dishId, dishId))
    .orderBy(asc(copiedIngredients.positionInDish))
    .all();

const toNutrients = (
  rows: readonly { nutrient: string; amount: number }[],
): Ingredient["nutrients"] =>
  Object.fromEntries(
    rows.flatMap(({ nutrient, amount }) => (isNutrientName(nutrient) ? [[nutrient, amount]] : [])),
  );

const isReplaced = (db: DrizzleSqliteDODatabase, id: RecordId): boolean => {
  const ingredient = db
    .select({ dishId: ingredients.dishId, estimationId: ingredients.estimationId })
    .from(ingredients)
    .where(eq(ingredients.id, id))
    .get();
  if (ingredient !== undefined) {
    return !isCurrent(db, ingredient);
  }
  const copied = db
    .select({ dishId: copiedIngredients.dishId })
    .from(copiedIngredients)
    .where(eq(copiedIngredients.id, id))
    .get();
  return copied !== undefined && findNewestDishEstimationId(db, copied.dishId) !== undefined;
};

const isCurrent = (
  db: DrizzleSqliteDODatabase,
  { dishId, estimationId }: { dishId: RecordId; estimationId: string },
): boolean => findNewestDishEstimationId(db, dishId) === estimationId;

const findCurrentQuantity = (
  db: DrizzleSqliteDODatabase,
  ingredient: { id: RecordId; quantity: number },
  {
    proportions,
    uncorrectedSource,
  }: {
    proportions:
      | {
          table: typeof dishQuantityCorrectionIngredients;
          idColumn: typeof dishQuantityCorrectionIngredients.ingredientId;
        }
      | {
          table: typeof dishQuantityCorrectionCopiedIngredients;
          idColumn: typeof dishQuantityCorrectionCopiedIngredients.copiedIngredientId;
        };
    uncorrectedSource: QuantitySource;
  },
): Pick<Ingredient, "quantity" | "quantitySource"> => {
  const corrected = findLatestCorrection(db, ingredientQuantityCorrections, "quantity", {
    recordType: "ingredient",
    recordId: ingredient.id,
  });
  const proportioned = db
    .select({
      quantity: proportions.table.quantity,
      sequence: syncWriteRecordChanges.recordChangeSequence,
    })
    .from(proportions.table)
    .innerJoin(
      syncWriteRecordChanges,
      eq(syncWriteRecordChanges.syncWriteReceiptId, proportions.table.syncWriteReceiptId),
    )
    .where(eq(proportions.idColumn, ingredient.id))
    .orderBy(desc(syncWriteRecordChanges.recordChangeSequence))
    .limit(1)
    .get();
  const latest = [
    corrected === undefined
      ? undefined
      : { quantity: corrected.value, sequence: corrected.sequence },
    proportioned,
  ]
    .filter((found) => found !== undefined)
    .toSorted((a, b) => b.sequence - a.sequence)[0];
  return {
    quantity: latest?.quantity ?? ingredient.quantity,
    quantitySource: corrected === undefined ? uncorrectedSource : "corrected",
  };
};

const toNutrientSource = ({
  foodNumber,
  labelBasisGrams,
}: {
  foodNumber: string | null;
  labelBasisGrams: number | null;
}): IngredientNutrientSource => {
  if (labelBasisGrams !== null) {
    return { type: "nutrition_label", labelBasisGrams };
  }
  if (foodNumber !== null) {
    return { type: "food_composition", foodNumber };
  }
  return { type: "estimated" };
};
