import { type SQL, and, eq, inArray, lt, notExists } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { alias } from "drizzle-orm/sqlite-core";
import { dishTables } from "../../dish/durable-object/dish-tables";
import type { RecordId } from "../../domain/record-id";
import { isOneOfIds } from "../../durable-object/is-one-of-ids";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { ingredientTables } from "../../ingredient/durable-object/ingredient-tables";
import type { MealUserEdit } from "../domain/meal-user-edit";

const { syncWriteReceipts, syncWriteRecordChanges, syncRequestLogs } = syncLedgerTables;
const { dishes, dishIngredientEdits } = dishTables;
const { ingredients } = ingredientTables;

export const findUserEdits = (
  db: DrizzleSqliteDODatabase,
  mealIds: readonly RecordId[],
): MealUserEdit[] => {
  const dishIds = db
    .select({ id: dishes.id })
    .from(dishes)
    .where(isOneOfIds(dishes.mealId, mealIds));
  const ingredientIds = db
    .select({ id: ingredients.id })
    .from(ingredients)
    .where(inArray(ingredients.dishId, dishIds));
  return [
    ...findEditsOfRecords(
      db,
      and(
        eq(syncWriteReceipts.recordType, "meal"),
        eq(syncWriteReceipts.kind, "update"),
        isOneOfIds(syncWriteReceipts.recordId, mealIds),
      ),
    ),
    ...findEditsOfRecords(
      db,
      and(
        eq(syncWriteReceipts.recordType, "dish"),
        inArray(syncWriteReceipts.kind, ["create", "update"]),
        inArray(syncWriteReceipts.recordId, dishIds),
      ),
    ),
    ...findEditsOfRecords(
      db,
      and(
        eq(syncWriteReceipts.recordType, "ingredient"),
        inArray(syncWriteReceipts.kind, ["create", "update"]),
        inArray(syncWriteReceipts.recordId, ingredientIds),
      ),
    ),
    ...db
      .select({ recordId: dishIngredientEdits.dishId, editedAt: syncRequestLogs.receivedAt })
      .from(dishIngredientEdits)
      .innerJoin(
        syncWriteReceipts,
        eq(syncWriteReceipts.id, dishIngredientEdits.syncWriteReceiptId),
      )
      .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
      .where(
        and(
          inArray(dishIngredientEdits.dishId, dishIds),
          eq(syncWriteReceipts.kind, "delete"),
          isNotAppendedToSentTextRequest(db),
        ),
      )
      .all(),
  ];
};

const findEditsOfRecords = (
  db: DrizzleSqliteDODatabase,
  isEditOfRecords: SQL | undefined,
): MealUserEdit[] =>
  db
    .select({ recordId: syncWriteReceipts.recordId, editedAt: syncRequestLogs.receivedAt })
    .from(syncWriteReceipts)
    .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
    .innerJoin(
      syncWriteRecordChanges,
      eq(syncWriteRecordChanges.syncWriteReceiptId, syncWriteReceipts.id),
    )
    .where(and(isEditOfRecords, isNotAppendedToSentTextRequest(db)))
    .all();

const isNotAppendedToSentTextRequest = (db: DrizzleSqliteDODatabase): SQL => {
  const precedingSentTextReceipts = alias(syncWriteReceipts, "preceding_sent_text_receipts");
  return notExists(
    db
      .select({ id: precedingSentTextReceipts.id })
      .from(precedingSentTextReceipts)
      .where(
        and(
          eq(precedingSentTextReceipts.syncRequestLogId, syncWriteReceipts.syncRequestLogId),
          lt(precedingSentTextReceipts.positionInRequest, syncWriteReceipts.positionInRequest),
          eq(precedingSentTextReceipts.recordType, "sent_text"),
          eq(precedingSentTextReceipts.kind, "create"),
        ),
      ),
  );
};
