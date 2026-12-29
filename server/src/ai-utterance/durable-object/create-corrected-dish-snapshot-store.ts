import { and, asc, eq, type SQL } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../../domain/record-id";
import { toNutrientSource } from "../../ingredient/durable-object/to-nutrient-source";
import { toNutrients } from "../../ingredient/durable-object/to-nutrients";
import type { CorrectedDishSnapshot } from "../domain/corrected-dish-snapshot";
import type { CorrectedDishSnapshotStore } from "../domain/corrected-dish-snapshot-store";
import { correctedDishSnapshotTables } from "./corrected-dish-snapshot-tables";

const {
  correctedDishSnapshots: snapshots,
  correctedDishSnapshotQuantities: quantities,
  correctedDishSnapshotIngredients: ingredients,
  correctedDishSnapshotFoodCompositionIngredients: foodCompositionIngredients,
  correctedDishSnapshotNutritionLabelIngredients: nutritionLabelIngredients,
  correctedDishSnapshotEnteredNutrientIngredients: enteredNutrientIngredients,
  correctedDishSnapshotShopPublishedIngredients: shopPublishedIngredients,
  correctedDishSnapshotIngredientNutrients: ingredientNutrients,
} = correctedDishSnapshotTables;

export const createCorrectedDishSnapshotStore = (
  db: DrizzleSqliteDODatabase,
): CorrectedDishSnapshotStore => ({
  findOfUtterance: (aiUtteranceId) =>
    db
      .select({
        id: snapshots.dishId,
        mealId: snapshots.mealId,
        name: snapshots.name,
        positionInMeal: snapshots.positionInMeal,
        quantity: {
          value: quantities.quantity,
          unit: quantities.unit,
          source: quantities.quantitySource,
        },
      })
      .from(snapshots)
      .leftJoin(
        quantities,
        and(
          eq(quantities.aiUtteranceId, snapshots.aiUtteranceId),
          eq(quantities.dishId, snapshots.dishId),
        ),
      )
      .where(eq(snapshots.aiUtteranceId, aiUtteranceId))
      .orderBy(asc(snapshots.mealId), asc(snapshots.positionInMeal), asc(snapshots.dishId))
      .all()
      .map(({ quantity, ...dish }) => ({
        dish: { ...dish, quantity: quantity ?? undefined },
        ingredients: findIngredients(db, { aiUtteranceId, dishId: dish.id }),
      })),
  insert: (aiUtteranceId, { dish, ingredients: snapshotIngredients }) => {
    const key = { aiUtteranceId, dishId: dish.id };
    db.insert(snapshots)
      .values({
        ...key,
        mealId: dish.mealId,
        name: dish.name,
        positionInMeal: dish.positionInMeal,
      })
      .run();
    if (dish.quantity !== undefined) {
      const { value, unit, source } = dish.quantity;
      db.insert(quantities)
        .values({ ...key, quantity: value, unit, quantitySource: source })
        .run();
    }
    for (const ingredient of snapshotIngredients) {
      insertIngredient(db, key, ingredient);
    }
  },
  removeOfUtterance: (aiUtteranceId) => {
    db.delete(snapshots).where(eq(snapshots.aiUtteranceId, aiUtteranceId)).run();
  },
  removeOfDish: (dishId) => removeWhere(db, eq(snapshots.dishId, dishId)),
  removeOfMeal: (mealId) => removeWhere(db, eq(snapshots.mealId, mealId)),
});

const removeWhere = (
  db: DrizzleSqliteDODatabase,
  condition: SQL,
): { aiUtteranceIds: RecordId[] } => ({
  aiUtteranceIds: db
    .delete(snapshots)
    .where(condition)
    .returning({ aiUtteranceId: snapshots.aiUtteranceId })
    .all()
    .map(({ aiUtteranceId }) => aiUtteranceId),
});

type SnapshotKey = { aiUtteranceId: RecordId; dishId: RecordId };

type SnapshotIngredient = CorrectedDishSnapshot["ingredients"][number];

const insertIngredient = (
  db: DrizzleSqliteDODatabase,
  { aiUtteranceId, dishId }: SnapshotKey,
  { id: ingredientId, nutrientSource, nutrients, ...ingredient }: SnapshotIngredient,
): void => {
  const key = { aiUtteranceId, ingredientId };
  db.insert(ingredients)
    .values({ ...key, dishId, ...ingredient })
    .run();
  if (nutrientSource.type === "food_composition") {
    db.insert(foodCompositionIngredients)
      .values({ ...key, foodNumber: nutrientSource.foodNumber })
      .run();
  }
  if (nutrientSource.type === "nutrition_label") {
    db.insert(nutritionLabelIngredients)
      .values({ ...key, labelBasisGrams: nutrientSource.labelBasisGrams })
      .run();
  }
  if (nutrientSource.type === "entered") {
    db.insert(enteredNutrientIngredients)
      .values({ ...key, basisGrams: nutrientSource.basisGrams })
      .run();
  }
  if (nutrientSource.type === "shop_published") {
    db.insert(shopPublishedIngredients)
      .values({ ...key, ...nutrientSource.publication })
      .run();
  }
  for (const [nutrient, amountPerBasis] of Object.entries(nutrients)) {
    db.insert(ingredientNutrients)
      .values({ ...key, nutrient, amountPerBasis })
      .run();
  }
};

const findIngredients = (
  db: DrizzleSqliteDODatabase,
  { aiUtteranceId, dishId }: SnapshotKey,
): SnapshotIngredient[] =>
  db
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
    })
    .from(ingredients)
    .leftJoin(
      foodCompositionIngredients,
      and(
        eq(foodCompositionIngredients.aiUtteranceId, ingredients.aiUtteranceId),
        eq(foodCompositionIngredients.ingredientId, ingredients.ingredientId),
      ),
    )
    .leftJoin(
      nutritionLabelIngredients,
      and(
        eq(nutritionLabelIngredients.aiUtteranceId, ingredients.aiUtteranceId),
        eq(nutritionLabelIngredients.ingredientId, ingredients.ingredientId),
      ),
    )
    .leftJoin(
      enteredNutrientIngredients,
      and(
        eq(enteredNutrientIngredients.aiUtteranceId, ingredients.aiUtteranceId),
        eq(enteredNutrientIngredients.ingredientId, ingredients.ingredientId),
      ),
    )
    .leftJoin(
      shopPublishedIngredients,
      and(
        eq(shopPublishedIngredients.aiUtteranceId, ingredients.aiUtteranceId),
        eq(shopPublishedIngredients.ingredientId, ingredients.ingredientId),
      ),
    )
    .where(and(eq(ingredients.aiUtteranceId, aiUtteranceId), eq(ingredients.dishId, dishId)))
    .orderBy(asc(ingredients.positionInDish), asc(ingredients.ingredientId))
    .all()
    .map(({ ingredient: { ingredientId, ...ingredient }, ...source }) => ({
      id: ingredientId,
      name: ingredient.name,
      quantity: ingredient.quantity,
      quantitySource: ingredient.quantitySource,
      unit: ingredient.unit,
      edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
      positionInDish: ingredient.positionInDish,
      addedByUser: ingredient.addedByUser,
      nutrientSource: toNutrientSource(source),
      nutrients: toNutrients(
        db
          .select({
            nutrient: ingredientNutrients.nutrient,
            amount: ingredientNutrients.amountPerBasis,
          })
          .from(ingredientNutrients)
          .where(
            and(
              eq(ingredientNutrients.aiUtteranceId, aiUtteranceId),
              eq(ingredientNutrients.ingredientId, ingredientId),
            ),
          )
          .all(),
      ),
    }));
