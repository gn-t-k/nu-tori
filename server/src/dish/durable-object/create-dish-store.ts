import { and, count, desc, eq, inArray } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { QuantitySource } from "../../domain/quantity-source";
import type { RecordId } from "../../domain/record-id";
import type { CorrectionTable } from "../../durable-object/correction-table";
import { findLatestCorrection } from "../../durable-object/find-latest-correction";
import { removeCorrectionsOfRecord } from "../../durable-object/remove-corrections-of-record";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { estimationEndedAt } from "../../estimation/durable-object/estimation-ended-at";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import { ingredientTables } from "../../ingredient/durable-object/ingredient-tables";
import { mealTables } from "../../meal/durable-object/meal-tables";
import type { DishStore } from "../domain/dish-store";
import { dishTables } from "./dish-tables";
import { findNewestDishEstimatedQuantity } from "./find-newest-dish-estimated-quantity";

const {
  dishes,
  dishEstimationApplications,
  dishEstimatedQuantities,
  dishNameCorrections,
  dishQuantityCorrections,
  dishQuantityCorrectionIngredients,
  dishEstimationSchedules,
  dishDeletions,
  dishCopies,
  dishCopyQuantities,
  dishQuantityCorrectionCopiedIngredients,
} = dishTables;
const { syncWriteReceipts } = syncLedgerTables;
const { ingredients, ingredientQuantityCorrections, copiedIngredients } = ingredientTables;
const { mealEatenAtCorrections } = mealTables;
const { estimations, estimationCompletions, estimationAbandonments } = estimationTables;

// 料理の ID は食事の数ほど届きうるので、変数の上限（100）を超えないよう1行ずつ消し・書く
export const createDishStore = (db: DrizzleSqliteDODatabase): DishStore => ({
  find: (id) => {
    const dish = db.select().from(dishes).where(eq(dishes.id, id)).get();
    if (dish === undefined) {
      return undefined;
    }
    const baseQuantity = findBaseQuantity(db, id);
    const correctedQuantity = findLatestQuantity(db, id);
    return {
      ...dish,
      name: findLatestName(db, id) ?? dish.name,
      quantity:
        baseQuantity === undefined
          ? undefined
          : {
              value: correctedQuantity ?? baseQuantity.quantity,
              unit: baseQuantity.unit,
              source: correctedQuantity === undefined ? baseQuantity.source : "corrected",
            },
      version: countVersion(db, dish),
    };
  },
  findName: (id) => {
    const dish = db.select({ name: dishes.name }).from(dishes).where(eq(dishes.id, id)).get();
    return dish === undefined ? undefined : (findLatestName(db, id) ?? dish.name);
  },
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
      if (isCopiedIngredient(db, ingredientId)) {
        db.insert(dishQuantityCorrectionCopiedIngredients)
          .values({
            syncWriteReceiptId: receiptId.value,
            copiedIngredientId: ingredientId,
            quantity,
          })
          .run();
      } else {
        db.insert(dishQuantityCorrectionIngredients)
          .values({ syncWriteReceiptId: receiptId.value, ingredientId, quantity })
          .run();
      }
    }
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

// 修正は控えの索引 sync_write_receipts_record (record_type, record_id) で引く。材料の分を材料と控えの結合で書くと、統計の無い DB では控えの record_type だけで引き、材料への書き込みの控えを全部読むので、材料の ID の副問い合わせで書く
const countVersion = (
  db: DrizzleSqliteDODatabase,
  dish: { id: RecordId; mealId: RecordId },
): number =>
  1 +
  countCorrections(db, dishNameCorrections, receiptOfDish(dish.id)) +
  countCorrections(db, dishQuantityCorrections, receiptOfDish(dish.id)) +
  countCorrections(
    db,
    ingredientQuantityCorrections,
    and(
      eq(syncWriteReceipts.recordType, "ingredient"),
      inArray(
        syncWriteReceipts.recordId,
        db.select({ id: ingredients.id }).from(ingredients).where(eq(ingredients.dishId, dish.id)),
      ),
    ),
  ) +
  countCorrections(
    db,
    ingredientQuantityCorrections,
    and(
      eq(syncWriteReceipts.recordType, "ingredient"),
      inArray(
        syncWriteReceipts.recordId,
        db
          .select({ id: copiedIngredients.id })
          .from(copiedIngredients)
          .where(eq(copiedIngredients.dishId, dish.id)),
      ),
    ),
  ) +
  countCorrections(
    db,
    mealEatenAtCorrections,
    and(eq(syncWriteReceipts.recordType, "meal"), eq(syncWriteReceipts.recordId, dish.mealId)),
  ) +
  (db
    .select({ total: count() })
    .from(dishEstimationApplications)
    .innerJoin(estimations, eq(estimations.id, dishEstimationApplications.estimationId))
    .innerJoin(
      dishEstimationSchedules,
      eq(dishEstimationSchedules.estimationScheduleId, estimations.estimationScheduleId),
    )
    .where(eq(dishEstimationApplications.dishId, dish.id))
    .get()?.total ?? 0);

// 当てた推定の量があればそれ、無ければ写したときの量（#1254 の「今の値の出し方」）
const findBaseQuantity = (
  db: DrizzleSqliteDODatabase,
  dishId: RecordId,
): { quantity: number; unit: string; source: QuantitySource } | undefined => {
  const estimated = findNewestDishEstimatedQuantity(db, dishId);
  if (estimated !== undefined) {
    return { ...estimated, source: "estimated" };
  }
  const copied = db
    .select({
      quantity: dishCopyQuantities.quantity,
      unit: dishCopyQuantities.unit,
      source: dishCopyQuantities.quantitySource,
    })
    .from(dishCopyQuantities)
    .where(eq(dishCopyQuantities.dishId, dishId))
    .get();
  return copied;
};

const isCopiedIngredient = (db: DrizzleSqliteDODatabase, id: RecordId): boolean =>
  db
    .select({ id: copiedIngredients.id })
    .from(copiedIngredients)
    .where(eq(copiedIngredients.id, id))
    .get() !== undefined;

const findLatestName = (db: DrizzleSqliteDODatabase, dishId: RecordId): string | undefined =>
  findLatestCorrection(db, dishNameCorrections, "name", {
    recordType: "dish",
    recordId: dishId,
  })?.value;

const findLatestQuantity = (db: DrizzleSqliteDODatabase, dishId: RecordId): number | undefined =>
  findLatestCorrection(db, dishQuantityCorrections, "quantity", {
    recordType: "dish",
    recordId: dishId,
  })?.value;

const receiptOfDish = (dishId: RecordId) =>
  and(eq(syncWriteReceipts.recordType, "dish"), eq(syncWriteReceipts.recordId, dishId));

const countCorrections = (
  db: DrizzleSqliteDODatabase,
  corrections: CorrectionTable,
  receiptCondition: ReturnType<typeof and>,
): number =>
  db
    .select({ total: count() })
    .from(corrections)
    .innerJoin(syncWriteReceipts, eq(syncWriteReceipts.id, corrections.syncWriteReceiptId))
    .where(receiptCondition)
    .get()?.total ?? 0;
