import { and, asc, desc, eq, isNotNull, or } from "drizzle-orm";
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
  addedIngredients,
  foodCompositionIngredients,
  nutritionLabelIngredients,
  enteredNutrientIngredients,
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
    insertIngredientBody(db, ingredient);
    db.insert(estimatedIngredients)
      .values({ ingredientId: ingredient.id, dishId: ingredient.dishId, estimationId })
      .run();
  },
  insertCopy: ({ sourceIngredientId, quantitySource, ...ingredient }) => {
    insertIngredientBody(db, ingredient);
    db.insert(copiedIngredients)
      .values({
        ingredientId: ingredient.id,
        dishId: ingredient.dishId,
        sourceIngredientId,
        quantitySource,
      })
      .run();
  },
  insertAdded: ({ quantitySource, ...ingredient }) => {
    insertIngredientBody(db, ingredient);
    db.insert(addedIngredients).values({ ingredientId: ingredient.id, quantitySource }).run();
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

const insertIngredientBody = (
  db: DrizzleSqliteDODatabase,
  { nutrientSource, nutrients, ...ingredient }: Omit<Ingredient, "quantitySource" | "addedByUser">,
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
  if (nutrientSource.type === "entered") {
    db.insert(enteredNutrientIngredients)
      .values({ ingredientId: ingredient.id, basisGrams: nutrientSource.basisGrams })
      .run();
  }
  for (const [nutrient, amountPerBasis] of Object.entries(nutrients)) {
    db.insert(ingredientNutrients)
      .values({ id: generateRecordId(), ingredientId: ingredient.id, nutrient, amountPerBasis })
      .run();
  }
};

const findCurrentIdsOfDish = (db: DrizzleSqliteDODatabase, dishId: RecordId): RecordId[] => {
  const estimationId = findNewestDishEstimationId(db, dishId);
  return db
    .select({ id: ingredients.id })
    .from(ingredients)
    .leftJoin(estimatedIngredients, eq(estimatedIngredients.ingredientId, ingredients.id))
    .leftJoin(copiedIngredients, eq(copiedIngredients.ingredientId, ingredients.id))
    .leftJoin(addedIngredients, eq(addedIngredients.ingredientId, ingredients.id))
    .where(
      and(
        eq(ingredients.dishId, dishId),
        or(
          isNotNull(addedIngredients.ingredientId),
          estimationId === undefined
            ? isNotNull(copiedIngredients.ingredientId)
            : eq(estimatedIngredients.estimationId, estimationId),
        ),
      ),
    )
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
      enteredBasisGrams: enteredNutrientIngredients.basisGrams,
      estimatedIngredientId: estimatedIngredients.ingredientId,
      copiedQuantitySource: copiedIngredients.quantitySource,
      addedQuantitySource: addedIngredients.quantitySource,
    })
    .from(ingredients)
    .leftJoin(
      foodCompositionIngredients,
      eq(foodCompositionIngredients.ingredientId, ingredients.id),
    )
    .leftJoin(nutritionLabelIngredients, eq(nutritionLabelIngredients.ingredientId, ingredients.id))
    .leftJoin(
      enteredNutrientIngredients,
      eq(enteredNutrientIngredients.ingredientId, ingredients.id),
    )
    .leftJoin(estimatedIngredients, eq(estimatedIngredients.ingredientId, ingredients.id))
    .leftJoin(copiedIngredients, eq(copiedIngredients.ingredientId, ingredients.id))
    .leftJoin(addedIngredients, eq(addedIngredients.ingredientId, ingredients.id))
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
    addedByUser: found.addedQuantitySource !== null,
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

const toUncorrectedQuantitySource = ({
  ingredient,
  estimatedIngredientId,
  copiedQuantitySource,
  addedQuantitySource,
}: {
  ingredient: { id: RecordId };
  estimatedIngredientId: RecordId | null;
  copiedQuantitySource: QuantitySource | null;
  addedQuantitySource: QuantitySource | null;
}): QuantitySource => {
  if (estimatedIngredientId !== null) {
    return "estimated";
  }
  const quantitySource = copiedQuantitySource ?? addedQuantitySource;
  if (quantitySource !== null) {
    return quantitySource;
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
  enteredBasisGrams,
}: {
  foodNumber: string | null;
  labelBasisGrams: number | null;
  enteredBasisGrams: number | null;
}): IngredientNutrientSource => {
  if (enteredBasisGrams !== null) {
    return { type: "entered", basisGrams: enteredBasisGrams };
  }
  if (labelBasisGrams !== null) {
    return { type: "nutrition_label", labelBasisGrams };
  }
  if (foodNumber !== null) {
    return { type: "food_composition", foodNumber };
  }
  return { type: "estimated" };
};
