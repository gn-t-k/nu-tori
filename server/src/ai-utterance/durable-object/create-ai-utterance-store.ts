import { and, asc, desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { replyTables } from "../../reply/durable-object/reply-tables";
import type { AiUtterance, MealCorrectionsUndo } from "../domain/ai-utterance";
import type { AiUtteranceStore } from "../domain/ai-utterance-store";
import type { MealCorrection } from "../domain/meal-correction";
import { aiUtteranceTables } from "./ai-utterance-tables";
import { correctedDishSnapshotTables } from "./corrected-dish-snapshot-tables";

const {
  aiUtterances,
  aiUtteranceMeals,
  aiUtteranceMealCorrections,
  aiUtteranceMealCorrectionQuantities,
  aiUtteranceMealCorrectionNames,
  aiUtteranceMealCorrectionIngredients,
  aiUtteranceMealCorrectionUndos,
} = aiUtteranceTables;
const { correctedDishSnapshots } = correctedDishSnapshotTables;
const { replyGenerations, replyGenerationAttempts, replyGenerationAttemptResults, replyRequests } =
  replyTables;

export const createAiUtteranceStore = (db: DrizzleSqliteDODatabase): AiUtteranceStore => {
  const utterances = () =>
    db
      .select({
        id: aiUtterances.replyGenerationId,
        body: aiUtterances.body,
        sentTextId: replyRequests.sentTextId,
        undoReceiptId: aiUtteranceMealCorrectionUndos.syncWriteReceiptId,
      })
      .from(aiUtterances)
      .innerJoin(replyGenerations, eq(replyGenerations.id, aiUtterances.replyGenerationId))
      .innerJoin(replyRequests, eq(replyRequests.id, replyGenerations.replyRequestId))
      .leftJoin(
        aiUtteranceMealCorrectionUndos,
        eq(aiUtteranceMealCorrectionUndos.aiUtteranceId, aiUtterances.replyGenerationId),
      );
  const withMeals = (
    row: ReturnType<ReturnType<typeof utterances>["get"]>,
  ): AiUtterance | undefined => {
    if (row === undefined) {
      return undefined;
    }
    const meals = db
      .select({ mealId: aiUtteranceMeals.mealId })
      .from(aiUtteranceMeals)
      .where(eq(aiUtteranceMeals.aiUtteranceId, row.id))
      .orderBy(asc(aiUtteranceMeals.positionInUtterance))
      .all();
    const { undoReceiptId, ...utterance } = row;
    return {
      ...utterance,
      mealIds: meals.map(({ mealId }) => mealId),
      mealCorrections: findMealCorrections(db, row.id),
      mealCorrectionsUndo: findUndoState(db, row.id, undoReceiptId),
    };
  };
  return {
    find: (id) => withMeals(utterances().where(eq(aiUtterances.replyGenerationId, id)).get()),
    findOfSentText: (sentTextId) =>
      withMeals(utterances().where(eq(replyRequests.sentTextId, sentTextId)).get()),
    findLatestReply: () => {
      const latest = db
        .select({
          id: aiUtterances.replyGenerationId,
          repliedAt: replyGenerationAttemptResults.endedAt,
        })
        .from(aiUtterances)
        .innerJoin(
          replyGenerationAttempts,
          eq(replyGenerationAttempts.replyGenerationId, aiUtterances.replyGenerationId),
        )
        .innerJoin(
          replyGenerationAttemptResults,
          and(
            eq(replyGenerationAttemptResults.replyGenerationAttemptId, replyGenerationAttempts.id),
            eq(replyGenerationAttemptResults.result, "succeeded"),
          ),
        )
        .orderBy(desc(replyGenerationAttemptResults.endedAt))
        .limit(1)
        .get();
      const aiUtterance =
        latest &&
        withMeals(utterances().where(eq(aiUtterances.replyGenerationId, latest.id)).get());
      return latest && aiUtterance && { aiUtterance, repliedAt: latest.repliedAt };
    },
    insertMealCorrectionUndo: (receiptId, aiUtteranceId) => {
      db.insert(aiUtteranceMealCorrectionUndos)
        .values({ aiUtteranceId, syncWriteReceiptId: receiptId.value })
        .run();
    },
  };
};

const findUndoState = (
  db: DrizzleSqliteDODatabase,
  aiUtteranceId: RecordId,
  undoReceiptId: string | null,
): MealCorrectionsUndo => {
  if (undoReceiptId !== null) {
    return "undone";
  }
  const snapshot = db
    .select({ dishId: correctedDishSnapshots.dishId })
    .from(correctedDishSnapshots)
    .where(eq(correctedDishSnapshots.aiUtteranceId, aiUtteranceId))
    .limit(1)
    .get();
  return snapshot === undefined ? "unavailable" : "available";
};

const findMealCorrections = (
  db: DrizzleSqliteDODatabase,
  aiUtteranceId: RecordId,
): MealCorrection[] =>
  db
    .select({
      type: aiUtteranceMealCorrections.correctionType,
      mealId: aiUtteranceMealCorrections.mealId,
      dishId: aiUtteranceMealCorrections.dishId,
      ingredient: {
        ingredientId: aiUtteranceMealCorrectionIngredients.ingredientId,
        dishName: aiUtteranceMealCorrectionIngredients.dishName,
      },
      name: aiUtteranceMealCorrections.targetName,
      quantity: {
        unit: aiUtteranceMealCorrectionQuantities.unit,
        fromQuantity: aiUtteranceMealCorrectionQuantities.fromQuantity,
        toQuantity: aiUtteranceMealCorrectionQuantities.toQuantity,
      },
      toName: aiUtteranceMealCorrectionNames.toName,
    })
    .from(aiUtteranceMealCorrections)
    .leftJoin(
      aiUtteranceMealCorrectionIngredients,
      and(
        eq(
          aiUtteranceMealCorrectionIngredients.aiUtteranceId,
          aiUtteranceMealCorrections.aiUtteranceId,
        ),
        eq(
          aiUtteranceMealCorrectionIngredients.positionInUtterance,
          aiUtteranceMealCorrections.positionInUtterance,
        ),
      ),
    )
    .leftJoin(
      aiUtteranceMealCorrectionQuantities,
      and(
        eq(
          aiUtteranceMealCorrectionQuantities.aiUtteranceId,
          aiUtteranceMealCorrections.aiUtteranceId,
        ),
        eq(
          aiUtteranceMealCorrectionQuantities.positionInUtterance,
          aiUtteranceMealCorrections.positionInUtterance,
        ),
      ),
    )
    .leftJoin(
      aiUtteranceMealCorrectionNames,
      and(
        eq(aiUtteranceMealCorrectionNames.aiUtteranceId, aiUtteranceMealCorrections.aiUtteranceId),
        eq(
          aiUtteranceMealCorrectionNames.positionInUtterance,
          aiUtteranceMealCorrections.positionInUtterance,
        ),
      ),
    )
    .where(eq(aiUtteranceMealCorrections.aiUtteranceId, aiUtteranceId))
    .orderBy(asc(aiUtteranceMealCorrections.positionInUtterance))
    .all()
    .map(({ type, mealId, dishId, name, ingredient, quantity, toName }) => {
      const target = { mealId, dishId, name };
      return match(type)
        .returnType<MealCorrection>()
        .with("dish_quantity", (matched) => ({
          type: matched,
          ...target,
          ...requireStored(quantity),
        }))
        .with("dish_name", (matched) => ({
          type: matched,
          ...target,
          toName: requireStored(toName),
        }))
        .with("dish_deletion", (matched) => ({ type: matched, ...target }))
        .with("ingredient_quantity", (matched) => ({
          type: matched,
          ...target,
          ...requireStored(ingredient),
          ...requireStored(quantity),
        }))
        .with("ingredient_deletion", (matched) => ({
          type: matched,
          ...target,
          ...requireStored(ingredient),
        }))
        .exhaustive();
    });

const requireStored = <T>(value: T | null): T => {
  if (value === null) {
    throw new Error("食事の直しに、種類に要る値が無い");
  }
  return value;
};
