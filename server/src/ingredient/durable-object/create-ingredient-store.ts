import { type SQL, asc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { QuantitySource } from "../../domain/quantity-source";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { dishTables } from "../../dish/durable-object/dish-tables";
import { findNewestDishEstimationIds } from "../../dish/durable-object/find-newest-dish-estimation-ids";
import { findLatestCorrections } from "../../durable-object/find-latest-corrections";
import { isOneOfIds } from "../../durable-object/is-one-of-ids";
import { nameContainsAny } from "../../durable-object/name-contains-any";
import { removeCorrectionsOfRecord } from "../../durable-object/remove-corrections-of-record";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import type { Ingredient } from "../domain/ingredient";
import type { IngredientStore } from "../domain/ingredient-store";
import { ingredientTables } from "./ingredient-tables";
import { toNutrientSource } from "./to-nutrient-source";
import { toNutrients } from "./to-nutrients";

const { dishes, dishQuantityCorrectionIngredients } = dishTables;
const { syncWriteRecordChanges } = syncLedgerTables;
const {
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
} = ingredientTables;

// 材料の ID は食事の数ほど届きうるので、変数の上限（100）を超えないよう1行ずつ消し・書く
export const createIngredientStore = (db: DrizzleSqliteDODatabase): IngredientStore => ({
  find: (id) => findIngredients(db, isOneOfIds(ingredients.id, [id]))[0],
  findMany: (ids) =>
    new Map(
      findIngredients(db, isOneOfIds(ingredients.id, ids)).map((ingredient) => [
        ingredient.id,
        ingredient,
      ]),
    ),
  findCurrentOfDishes: (dishIds) =>
    Map.groupBy(
      findIngredients(db, isOneOfIds(ingredients.dishId, dishIds)),
      ({ dishId }) => dishId,
    ),
  findMealIdsNamed: (words) =>
    new Set(
      db
        .select({ mealId: dishes.mealId })
        .from(dishes)
        .where(
          isOneOfIds(
            dishes.id,
            findCurrentIngredientRows(db, nameContainsAny(ingredients.name, words)).map(
              ({ ingredient }) => ingredient.dishId,
            ),
          ),
        )
        .all()
        .map(({ mealId }) => mealId),
    ),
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
  countCurrentOfDishes: (dishIds) =>
    new Map(
      [
        ...Map.groupBy(
          findCurrentIngredientRows(db, isOneOfIds(ingredients.dishId, dishIds)),
          ({ ingredient }) => ingredient.dishId,
        ),
      ].map(([dishId, rows]) => [dishId, rows.length]),
    ),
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
  insertInitial: ({ quantitySource, ...ingredient }) => {
    insertIngredientBody(db, ingredient);
    db.insert(initialIngredients).values({ ingredientId: ingredient.id, quantitySource }).run();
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
  if (nutrientSource.type === "shop_published") {
    db.insert(shopPublishedIngredients)
      .values({ ingredientId: ingredient.id, ...nutrientSource.publication })
      .run();
  }
  for (const [nutrient, amountPerBasis] of Object.entries(nutrients)) {
    db.insert(ingredientNutrients)
      .values({ id: generateRecordId(), ingredientId: ingredient.id, nutrient, amountPerBasis })
      .run();
  }
};

const findCurrentIdsOfDish = (db: DrizzleSqliteDODatabase, dishId: RecordId): RecordId[] =>
  findCurrentIngredientRows(db, eq(ingredients.dishId, dishId)).map(
    ({ ingredient }) => ingredient.id,
  );

const isReplaced = (db: DrizzleSqliteDODatabase, id: RecordId): boolean => {
  const ingredient = db
    .select({ dishId: ingredients.dishId })
    .from(ingredients)
    .where(eq(ingredients.id, id))
    .get();
  return ingredient !== undefined && !findCurrentIdsOfDish(db, ingredient.dishId).includes(id);
};

const findIngredients = (db: DrizzleSqliteDODatabase, condition: SQL): Ingredient[] => {
  const rows = findCurrentIngredientRows(db, condition);
  if (rows.length === 0) {
    return [];
  }
  const ids = rows.map(({ ingredient }) => ingredient.id);
  const correctedQuantities = findLatestCorrections(db, ingredientQuantityCorrections, "quantity", {
    recordType: "ingredient",
    recordIds: ids,
  });
  const proportionedQuantities = findLatestProportionedQuantities(db, ids);
  const nutrientsOfIngredients = Map.groupBy(
    db
      .select({
        ingredientId: ingredientNutrients.ingredientId,
        nutrient: ingredientNutrients.nutrient,
        amount: ingredientNutrients.amountPerBasis,
      })
      .from(ingredientNutrients)
      .where(isOneOfIds(ingredientNutrients.ingredientId, ids))
      .all(),
    ({ ingredientId }) => ingredientId,
  );
  return rows.map((row) => {
    const { ingredient } = row;
    const corrected = correctedQuantities.get(ingredient.id);
    const proportioned = proportionedQuantities.get(ingredient.id);
    const latest = [
      corrected === undefined
        ? undefined
        : { quantity: corrected.value, sequence: corrected.sequence },
      proportioned,
    ]
      .filter((found) => found !== undefined)
      .toSorted((a, b) => b.sequence - a.sequence)[0];
    return {
      ...ingredient,
      quantity: latest?.quantity ?? ingredient.quantity,
      quantitySource: corrected === undefined ? toUncorrectedQuantitySource(row) : "corrected",
      addedByUser: row.addedQuantitySource !== null,
      nutrientSource: toNutrientSource(row),
      nutrients: toNutrients(nutrientsOfIngredients.get(ingredient.id) ?? []),
    };
  });
};

const findCurrentIngredientRows = (db: DrizzleSqliteDODatabase, condition: SQL) => {
  const rows = db
    .select({
      ingredient: ingredients,
      foodNumber: foodCompositionIngredients.foodNumber,
      labelBasisGrams: nutritionLabelIngredients.labelBasisGrams,
      enteredBasisGrams: enteredNutrientIngredients.basisGrams,
      shopPublication: {
        shop: shopPublishedIngredients.shop,
        item: shopPublishedIngredients.item,
        section: shopPublishedIngredients.section,
        size: shopPublishedIngredients.size,
        url: shopPublishedIngredients.url,
        checkedAt: shopPublishedIngredients.checkedAt,
        valuesChangedAt: shopPublishedIngredients.valuesChangedAt,
      },
      estimationId: estimatedIngredients.estimationId,
      copiedQuantitySource: copiedIngredients.quantitySource,
      initialQuantitySource: initialIngredients.quantitySource,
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
    .leftJoin(shopPublishedIngredients, eq(shopPublishedIngredients.ingredientId, ingredients.id))
    .leftJoin(estimatedIngredients, eq(estimatedIngredients.ingredientId, ingredients.id))
    .leftJoin(copiedIngredients, eq(copiedIngredients.ingredientId, ingredients.id))
    .leftJoin(initialIngredients, eq(initialIngredients.ingredientId, ingredients.id))
    .leftJoin(addedIngredients, eq(addedIngredients.ingredientId, ingredients.id))
    .where(condition)
    .orderBy(asc(ingredients.positionInDish))
    .all();
  if (rows.length === 0) {
    return [];
  }
  const newestEstimationIds = findNewestDishEstimationIds(db, [
    ...new Set(rows.map(({ ingredient }) => ingredient.dishId)),
  ]);
  return rows.filter(
    ({
      ingredient,
      estimationId,
      copiedQuantitySource,
      initialQuantitySource,
      addedQuantitySource,
    }) => {
      const newestEstimationId = newestEstimationIds.get(ingredient.dishId);
      return (
        addedQuantitySource !== null ||
        (newestEstimationId === undefined
          ? copiedQuantitySource !== null || initialQuantitySource !== null
          : estimationId === newestEstimationId)
      );
    },
  );
};

const toUncorrectedQuantitySource = ({
  ingredient,
  estimationId,
  copiedQuantitySource,
  initialQuantitySource,
  addedQuantitySource,
}: {
  ingredient: { id: RecordId };
  estimationId: string | null;
  copiedQuantitySource: QuantitySource | null;
  initialQuantitySource: QuantitySource | null;
  addedQuantitySource: QuantitySource | null;
}): QuantitySource => {
  if (estimationId !== null) {
    return "estimated";
  }
  const quantitySource = copiedQuantitySource ?? initialQuantitySource ?? addedQuantitySource;
  if (quantitySource !== null) {
    return quantitySource;
  }
  throw new Error(`材料の作られた経路が無い: ${ingredient.id}`);
};

const findLatestProportionedQuantities = (
  db: DrizzleSqliteDODatabase,
  ingredientIds: readonly RecordId[],
): Map<RecordId, { quantity: number; sequence: number }> =>
  new Map(
    db
      .select({
        ingredientId: dishQuantityCorrectionIngredients.ingredientId,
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
      .where(isOneOfIds(dishQuantityCorrectionIngredients.ingredientId, ingredientIds))
      .orderBy(asc(syncWriteRecordChanges.recordChangeSequence))
      .all()
      .map((proportioned) => [proportioned.ingredientId, proportioned]),
  );
