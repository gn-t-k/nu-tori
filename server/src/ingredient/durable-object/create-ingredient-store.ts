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

const { dishes, dishQuantityCorrectionIngredients } = dishTables;
const { syncWriteRecordChanges } = syncLedgerTables;
const {
  ingredients,
  estimatedIngredients,
  copiedIngredients,
  foodCompositionIngredients,
  nutritionLabelIngredients,
  ingredientNutrients,
  ingredientQuantityCorrections,
  ingredientDeletions,
} = ingredientTables;

// 材料の ID は食事の数ほど届きうるので、変数の上限（100）を超えないよう1行ずつ消し・書く
export const createIngredientStore = (db: DrizzleSqliteDODatabase): IngredientStore => ({
  find: (id) => findIngredient(db, id),
  hasDeletion: (id) =>
    db
      .select({ id: ingredientDeletions.ingredientId })
      .from(ingredientDeletions)
      .where(eq(ingredientDeletions.ingredientId, id))
      .get() !== undefined || isReplaced(db, id),
  isReplaced: (id) => isReplaced(db, id),
  findIdsOfMeal: (mealId) =>
    db
      .select({ id: ingredients.id })
      .from(ingredients)
      .innerJoin(dishes, eq(dishes.id, ingredients.dishId))
      .where(eq(dishes.mealId, mealId))
      .all()
      .map(({ id }) => id),
  findIdsOfDish: (dishId) =>
    db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(eq(ingredients.dishId, dishId))
      .all()
      .map(({ id }) => id),
  findCurrentIdsOfDish: (dishId) => findCurrentIdsOfDish(db, dishId),
  insert: ({ estimationId, ...ingredient }) => {
    insertIngredient(db, ingredient);
    db.insert(estimatedIngredients)
      .values({ ingredientId: ingredient.id, dishId: ingredient.dishId, estimationId })
      .run();
  },
  insertCopy: ({ sourceIngredientId, quantitySource, ...ingredient }) => {
    insertIngredient(db, ingredient);
    db.insert(copiedIngredients)
      .values({
        ingredientId: ingredient.id,
        dishId: ingredient.dishId,
        sourceIngredientId,
        quantitySource,
      })
      .run();
  },
  insertQuantityCorrection: (receiptId, quantity) => {
    db.insert(ingredientQuantityCorrections)
      .values({ syncWriteReceiptId: receiptId.value, quantity })
      .run();
  },
  remove: (ids) => {
    for (const id of ids) {
      db.delete(ingredients).where(eq(ingredients.id, id)).run();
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

// 作られた経路の行は、insert と insertCopy が書き分ける
const insertIngredient = (
  db: DrizzleSqliteDODatabase,
  { nutrientSource, nutrients, ...ingredient }: Omit<Ingredient, "quantitySource">,
): void => {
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
};

// 当てた推定があればいちばん新しい推定の材料、無ければ写した材料（#1254 の「今の値の出し方」）
const findCurrentIdsOfDish = (db: DrizzleSqliteDODatabase, dishId: RecordId): RecordId[] => {
  const estimationId = findNewestDishEstimationId(db, dishId);
  const query =
    estimationId === undefined
      ? db
          .select({ id: ingredients.id })
          .from(ingredients)
          .innerJoin(copiedIngredients, eq(copiedIngredients.ingredientId, ingredients.id))
          .where(eq(ingredients.dishId, dishId))
      : db
          .select({ id: ingredients.id })
          .from(ingredients)
          .innerJoin(estimatedIngredients, eq(estimatedIngredients.ingredientId, ingredients.id))
          .where(
            and(
              eq(ingredients.dishId, dishId),
              eq(estimatedIngredients.estimationId, estimationId),
            ),
          );
  return query
    .orderBy(asc(ingredients.positionInDish))
    .all()
    .map(({ id }) => id);
};

const isReplaced = (db: DrizzleSqliteDODatabase, id: RecordId): boolean => {
  const ingredient = db
    .select({ dishId: ingredients.dishId })
    .from(ingredients)
    .where(eq(ingredients.id, id))
    .get();
  return ingredient !== undefined && !findCurrentIdsOfDish(db, ingredient.dishId).includes(id);
};

const findIngredient = (db: DrizzleSqliteDODatabase, id: RecordId): Ingredient | undefined => {
  const found = db
    .select({
      ingredient: ingredients,
      foodNumber: foodCompositionIngredients.foodNumber,
      labelBasisGrams: nutritionLabelIngredients.labelBasisGrams,
      estimatedIngredientId: estimatedIngredients.ingredientId,
      copiedQuantitySource: copiedIngredients.quantitySource,
    })
    .from(ingredients)
    .leftJoin(
      foodCompositionIngredients,
      eq(foodCompositionIngredients.ingredientId, ingredients.id),
    )
    .leftJoin(nutritionLabelIngredients, eq(nutritionLabelIngredients.ingredientId, ingredients.id))
    .leftJoin(estimatedIngredients, eq(estimatedIngredients.ingredientId, ingredients.id))
    .leftJoin(copiedIngredients, eq(copiedIngredients.ingredientId, ingredients.id))
    .where(eq(ingredients.id, id))
    .get();
  if (
    found === undefined ||
    !findCurrentIdsOfDish(db, found.ingredient.dishId).includes(found.ingredient.id)
  ) {
    return undefined;
  }
  return {
    ...found.ingredient,
    ...findCurrentQuantity(db, found.ingredient, toUncorrectedQuantitySource(found)),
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

// 推定の材料はいつも推定の量、写した材料は写したときの量の出どころ（#1254 の「今の値の出し方」）
const toUncorrectedQuantitySource = ({
  ingredient,
  estimatedIngredientId,
  copiedQuantitySource,
}: {
  ingredient: { id: RecordId };
  estimatedIngredientId: RecordId | null;
  copiedQuantitySource: QuantitySource | null;
}): QuantitySource => {
  if (estimatedIngredientId !== null) {
    return "estimated";
  }
  if (copiedQuantitySource !== null) {
    return copiedQuantitySource;
  }
  throw new Error(`材料の作られた経路が無い: ${ingredient.id}`);
};

const toNutrients = (
  rows: readonly { nutrient: string; amount: number }[],
): Ingredient["nutrients"] =>
  Object.fromEntries(
    rows.flatMap(({ nutrient, amount }) => (isNutrientName(nutrient) ? [[nutrient, amount]] : [])),
  );

const findCurrentQuantity = (
  db: DrizzleSqliteDODatabase,
  ingredient: { id: RecordId; quantity: number },
  uncorrectedSource: QuantitySource,
): Pick<Ingredient, "quantity" | "quantitySource"> => {
  const corrected = findLatestCorrection(db, ingredientQuantityCorrections, "quantity", {
    recordType: "ingredient",
    recordId: ingredient.id,
  });
  const proportioned = db
    .select({
      quantity: dishQuantityCorrectionIngredients.quantity,
      sequence: syncWriteRecordChanges.recordChangeSequence,
    })
    .from(dishQuantityCorrectionIngredients)
    .innerJoin(
      syncWriteRecordChanges,
      eq(
        syncWriteRecordChanges.syncWriteReceiptId,
        dishQuantityCorrectionIngredients.syncWriteReceiptId,
      ),
    )
    .where(eq(dishQuantityCorrectionIngredients.ingredientId, ingredient.id))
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
