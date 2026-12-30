import { and, count, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { QuantitySource } from "../../domain/quantity-source";
import type { RecordId } from "../../domain/record-id";
import type { CorrectionTable } from "../../durable-object/correction-table";
import { findLatestCorrections } from "../../durable-object/find-latest-corrections";
import { isOneOfIds } from "../../durable-object/is-one-of-ids";
import { nameContainsAny } from "../../durable-object/name-contains-any";
import { removeCorrectionsOfRecord } from "../../durable-object/remove-corrections-of-record";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { estimationEndedAt } from "../../estimation/durable-object/estimation-ended-at";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { ingredientTables } from "../../ingredient/durable-object/ingredient-tables";
import { mealTables } from "../../meal/durable-object/meal-tables";
import type { Dish } from "../domain/dish";
import type { DishStore } from "../domain/dish-store";
import { dishTables } from "./dish-tables";
import { findNewestDishEstimatedQuantities } from "./find-newest-dish-estimated-quantities";

const {
  dishes,
  dishEstimationApplications,
  dishEstimatedQuantities,
  dishNameCorrections,
  dishQuantityCorrections,
  dishQuantityCorrectionIngredients,
  dishEstimationSchedules,
  dishIngredientEdits,
  dishDeletions,
  dishCopies,
  dishCopyQuantities,
  dishInitialQuantities,
} = dishTables;
const { syncWriteReceipts, syncWriteRecordChanges } = syncLedgerTables;
const { ingredients, addedIngredients, ingredientQuantityCorrections } = ingredientTables;
const { mealEatenAtCorrections } = mealTables;
const { estimations, estimationCompletions, estimationAbandonments } = estimationTables;

// 料理の ID は食事の数ほど届きうるので、変数の上限（100）を超えないよう1行ずつ消し・書く
export const createDishStore = (db: DrizzleSqliteDODatabase): DishStore => ({
  find: (id) => findDishes(db, [id]).get(id),
  findMany: (ids) => findDishes(db, ids),
  findName: (id) => findNames(db, [id]).get(id),
  findNames: (ids) => findNames(db, ids),
  exists: (id) =>
    db.select({ id: dishes.id }).from(dishes).where(eq(dishes.id, id)).get() !== undefined,
  findNewestReestimationEndedAt: (id) =>
    db
      .select({ endedAt: estimationEndedAt })
      .from(dishEstimationApplications)
      .innerJoin(estimations, eq(estimations.id, dishEstimationApplications.estimationId))
      .innerJoin(
        dishEstimationSchedules,
        eq(dishEstimationSchedules.estimationScheduleId, estimations.estimationScheduleId),
      )
      .leftJoin(estimationCompletions, eq(estimationCompletions.estimationId, estimations.id))
      .leftJoin(estimationAbandonments, eq(estimationAbandonments.estimationId, estimations.id))
      .where(eq(dishEstimationApplications.dishId, id))
      .orderBy(desc(estimationEndedAt))
      .limit(1)
      .all()
      .map((row) => new Date(row.endedAt))[0],
  hasDeletion: (id) =>
    db
      .select({ id: dishDeletions.dishId })
      .from(dishDeletions)
      .where(eq(dishDeletions.dishId, id))
      .get() !== undefined,
  wasAddedByUser: (id) =>
    db
      .select({ id: syncWriteReceipts.id })
      .from(syncWriteReceipts)
      .where(
        and(
          eq(syncWriteReceipts.recordType, "dish"),
          eq(syncWriteReceipts.recordId, id),
          eq(syncWriteReceipts.kind, "create"),
          eq(syncWriteReceipts.result, "applied"),
        ),
      )
      .get() !== undefined,
  findIdsOfMeal: (mealId) =>
    db
      .select({ id: dishes.id })
      .from(dishes)
      .where(eq(dishes.mealId, mealId))
      .all()
      .map(({ id }) => id),
  findMealIdsNamed: (words) => findMealIdsNamed(db, words),
  insert: (dish) => {
    db.insert(dishes).values(dish).run();
  },
  insertCopy: (receiptId, { sourceDishId, quantity, ...dish }) => {
    db.insert(dishes).values(dish).run();
    db.insert(dishCopies)
      .values({ dishId: dish.id, sourceDishId, syncWriteReceiptId: receiptId.value })
      .run();
    if (quantity !== undefined) {
      db.insert(dishCopyQuantities)
        .values({
          dishId: dish.id,
          quantity: quantity.value,
          unit: quantity.unit,
          quantitySource: quantity.source,
        })
        .run();
    }
  },
  insertWithQuantity: ({ quantity, ...dish }) => {
    db.insert(dishes).values(dish).run();
    db.insert(dishInitialQuantities)
      .values({
        dishId: dish.id,
        quantity: quantity.value,
        unit: quantity.unit,
        quantitySource: quantity.source,
      })
      .run();
  },
  insertEstimationApplication: ({ dishId, estimationId, estimatedQuantity }) => {
    db.insert(dishEstimationApplications).values({ dishId, estimationId }).run();
    if (estimatedQuantity !== undefined) {
      db.insert(dishEstimatedQuantities)
        .values({ dishId, estimationId, ...estimatedQuantity })
        .run();
    }
  },
  insertNameCorrection: (receiptId, name) => {
    db.insert(dishNameCorrections).values({ syncWriteReceiptId: receiptId.value, name }).run();
  },
  insertQuantityCorrection: (receiptId, { value, proportionedIngredients }) => {
    db.insert(dishQuantityCorrections)
      .values({ syncWriteReceiptId: receiptId.value, quantity: value })
      .run();
    for (const { ingredientId, quantity } of proportionedIngredients) {
      db.insert(dishQuantityCorrectionIngredients)
        .values({ syncWriteReceiptId: receiptId.value, ingredientId, quantity })
        .run();
    }
  },
  insertIngredientEdit: (receiptId, edit) => {
    db.insert(dishIngredientEdits)
      .values({ syncWriteReceiptId: receiptId.value, ...edit })
      .run();
  },
  remove: (ids) => {
    for (const id of ids) {
      db.delete(dishes).where(eq(dishes.id, id)).run();
    }
  },
  removeCorrections: (ids) => {
    for (const id of ids) {
      for (const corrections of [dishNameCorrections, dishQuantityCorrections]) {
        removeCorrectionsOfRecord(db, corrections, { recordType: "dish", recordId: id });
      }
    }
  },
  insertDeletions: (ids, receiptId) => {
    for (const dishId of ids) {
      db.insert(dishDeletions).values({ dishId, syncWriteReceiptId: receiptId.value }).run();
    }
  },
});

const findDishes = (db: DrizzleSqliteDODatabase, ids: readonly RecordId[]): Map<RecordId, Dish> => {
  const rows = db.select().from(dishes).where(isOneOfIds(dishes.id, ids)).all();
  if (rows.length === 0) {
    return new Map();
  }
  const names = findLatestNames(db, ids);
  const baseQuantities = findBaseQuantities(db, ids);
  const correctedQuantities = findLatestCorrections(db, dishQuantityCorrections, "quantity", {
    recordType: "dish",
    recordIds: ids,
  });
  const versionIncrements = findVersionIncrements(db, ids);
  return new Map(
    rows.map((dish) => {
      const baseQuantity = baseQuantities.get(dish.id);
      const correctedQuantity = correctedQuantities.get(dish.id)?.value;
      return [
        dish.id,
        {
          ...dish,
          name: names.get(dish.id)?.value ?? dish.name,
          quantity:
            baseQuantity === undefined
              ? undefined
              : {
                  value: correctedQuantity ?? baseQuantity.quantity,
                  unit: baseQuantity.unit,
                  source: correctedQuantity === undefined ? baseQuantity.source : "corrected",
                },
          version: 1 + (versionIncrements.get(dish.id) ?? 0),
        },
      ];
    }),
  );
};

const findNames = (
  db: DrizzleSqliteDODatabase,
  ids: readonly RecordId[],
): Map<RecordId, string> => {
  const latestNames = findLatestNames(db, ids);
  return new Map(
    db
      .select({ id: dishes.id, name: dishes.name })
      .from(dishes)
      .where(isOneOfIds(dishes.id, ids))
      .all()
      .map(({ id, name }) => [id, latestNames.get(id)?.value ?? name]),
  );
};

const findMealIdsNamed = (db: DrizzleSqliteDODatabase, words: readonly string[]): Set<RecordId> => {
  const latestName = db
    .select({ name: dishNameCorrections.name })
    .from(dishNameCorrections)
    .innerJoin(syncWriteReceipts, eq(syncWriteReceipts.id, dishNameCorrections.syncWriteReceiptId))
    .innerJoin(
      syncWriteRecordChanges,
      eq(syncWriteRecordChanges.syncWriteReceiptId, dishNameCorrections.syncWriteReceiptId),
    )
    .where(and(eq(syncWriteReceipts.recordType, "dish"), eq(syncWriteReceipts.recordId, dishes.id)))
    .orderBy(desc(syncWriteRecordChanges.recordChangeSequence))
    .limit(1);
  return new Set(
    db
      .select({ mealId: dishes.mealId })
      .from(dishes)
      .where(nameContainsAny(sql`coalesce((${latestName}), ${dishes.name})`, words))
      .all()
      .map(({ mealId }) => mealId),
  );
};

const findLatestNames = (db: DrizzleSqliteDODatabase, dishIds: readonly RecordId[]) =>
  findLatestCorrections(db, dishNameCorrections, "name", {
    recordType: "dish",
    recordIds: dishIds,
  });

// 当てた推定の量があればそれ、無ければ写したとき（#1254 の「今の値の出し方」）か、作ったときの量
const findBaseQuantities = (
  db: DrizzleSqliteDODatabase,
  dishIds: readonly RecordId[],
): Map<RecordId, { quantity: number; unit: string; source: QuantitySource }> =>
  new Map([
    ...db
      .select({
        dishId: dishCopyQuantities.dishId,
        quantity: dishCopyQuantities.quantity,
        unit: dishCopyQuantities.unit,
        source: dishCopyQuantities.quantitySource,
      })
      .from(dishCopyQuantities)
      .where(isOneOfIds(dishCopyQuantities.dishId, dishIds))
      .all()
      .map(({ dishId, ...copied }) => [dishId, copied] as const),
    ...db
      .select({
        dishId: dishInitialQuantities.dishId,
        quantity: dishInitialQuantities.quantity,
        unit: dishInitialQuantities.unit,
        source: dishInitialQuantities.quantitySource,
      })
      .from(dishInitialQuantities)
      .where(isOneOfIds(dishInitialQuantities.dishId, dishIds))
      .all()
      .map(({ dishId, ...initial }) => [dishId, initial] as const),
    ...[...findNewestDishEstimatedQuantities(db, dishIds)].map(
      ([dishId, estimated]) => [dishId, { ...estimated, source: "estimated" }] as const,
    ),
  ]);

// 修正は控えの索引 sync_write_receipts_record (record_type, record_id) で引く。材料や食事の分を控えとの結合だけで絞ると、統計の無い DB では控えの record_type だけで引き、その種類の控えを全部読むので、ID の副問い合わせでも絞る
const findVersionIncrements = (
  db: DrizzleSqliteDODatabase,
  dishIds: readonly RecordId[],
): Map<RecordId, number> => {
  const ofDish = and(
    eq(syncWriteReceipts.recordType, "dish"),
    isOneOfIds(syncWriteReceipts.recordId, dishIds),
  );
  const increments = [
    ...countCorrections(db, dishNameCorrections, ofDish),
    ...countCorrections(db, dishQuantityCorrections, ofDish),
    ...db
      .select({ dishId: ingredients.dishId, increment: count() })
      .from(ingredientQuantityCorrections)
      .innerJoin(
        syncWriteReceipts,
        eq(syncWriteReceipts.id, ingredientQuantityCorrections.syncWriteReceiptId),
      )
      .innerJoin(ingredients, eq(ingredients.id, syncWriteReceipts.recordId))
      .where(
        and(
          eq(syncWriteReceipts.recordType, "ingredient"),
          inArray(
            syncWriteReceipts.recordId,
            db
              .select({ id: ingredients.id })
              .from(ingredients)
              .where(isOneOfIds(ingredients.dishId, dishIds)),
          ),
        ),
      )
      .groupBy(ingredients.dishId)
      .all(),
    ...db
      .select({ dishId: dishes.id, increment: count() })
      .from(mealEatenAtCorrections)
      .innerJoin(
        syncWriteReceipts,
        eq(syncWriteReceipts.id, mealEatenAtCorrections.syncWriteReceiptId),
      )
      .innerJoin(dishes, eq(dishes.mealId, syncWriteReceipts.recordId))
      .where(
        and(
          eq(syncWriteReceipts.recordType, "meal"),
          inArray(
            syncWriteReceipts.recordId,
            db.select({ id: dishes.mealId }).from(dishes).where(isOneOfIds(dishes.id, dishIds)),
          ),
          isOneOfIds(dishes.id, dishIds),
        ),
      )
      .groupBy(dishes.id)
      .all(),
    ...db
      .select({ dishId: dishEstimationApplications.dishId, increment: count() })
      .from(dishEstimationApplications)
      .innerJoin(estimations, eq(estimations.id, dishEstimationApplications.estimationId))
      .innerJoin(
        dishEstimationSchedules,
        eq(dishEstimationSchedules.estimationScheduleId, estimations.estimationScheduleId),
      )
      .where(isOneOfIds(dishEstimationApplications.dishId, dishIds))
      .groupBy(dishEstimationApplications.dishId)
      .all(),
    ...db
      .select({ dishId: ingredients.dishId, increment: count() })
      .from(addedIngredients)
      .innerJoin(ingredients, eq(ingredients.id, addedIngredients.ingredientId))
      .where(isOneOfIds(ingredients.dishId, dishIds))
      .groupBy(ingredients.dishId)
      .all(),
    ...db
      .select({
        dishId: dishIngredientEdits.dishId,
        increment: dishIngredientEdits.versionIncrement,
      })
      .from(dishIngredientEdits)
      .where(isOneOfIds(dishIngredientEdits.dishId, dishIds))
      .all(),
  ];
  const totals = new Map<RecordId, number>();
  for (const { dishId, increment } of increments) {
    totals.set(dishId, (totals.get(dishId) ?? 0) + increment);
  }
  return totals;
};

const countCorrections = (
  db: DrizzleSqliteDODatabase,
  corrections: CorrectionTable,
  receiptOfDish: SQL | undefined,
): { dishId: RecordId; increment: number }[] =>
  db
    .select({ dishId: syncWriteReceipts.recordId, increment: count() })
    .from(corrections)
    .innerJoin(syncWriteReceipts, eq(syncWriteReceipts.id, corrections.syncWriteReceiptId))
    .where(receiptOfDish)
    .groupBy(syncWriteReceipts.recordId)
    .all();
