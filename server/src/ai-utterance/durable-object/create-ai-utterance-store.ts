import { and, asc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import { replyTables } from "../../reply/durable-object/reply-tables";
import type { AiUtterance } from "../domain/ai-utterance";
import type { AiUtteranceStore } from "../domain/ai-utterance-store";
import type { MealCorrection } from "../domain/meal-correction";
import { aiUtteranceTables } from "./ai-utterance-tables";

const {
  aiUtterances,
  aiUtteranceMeals,
  aiUtteranceMealCorrections,
  aiUtteranceMealCorrectionQuantities,
  aiUtteranceMealCorrectionNames,
} = aiUtteranceTables;
const { replyGenerations, replyRequests } = replyTables;

export const createAiUtteranceStore = (db: DrizzleSqliteDODatabase): AiUtteranceStore => {
  const utterances = () =>
    db
      .select({
        id: aiUtterances.replyGenerationId,
        body: aiUtterances.body,
        sentTextId: replyRequests.sentTextId,
      })
      .from(aiUtterances)
      .innerJoin(replyGenerations, eq(replyGenerations.id, aiUtterances.replyGenerationId))
      .innerJoin(replyRequests, eq(replyRequests.id, replyGenerations.replyRequestId));
  const withMeals = (
    row: Omit<AiUtterance, "mealIds" | "mealCorrections"> | undefined,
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
    return {
      ...row,
      mealIds: meals.map(({ mealId }) => mealId),
      mealCorrections: findMealCorrections(db, row.id),
    };
  };
  return {
    find: (id) => withMeals(utterances().where(eq(aiUtterances.replyGenerationId, id)).get()),
    findOfSentText: (sentTextId) =>
      withMeals(utterances().where(eq(replyRequests.sentTextId, sentTextId)).get()),
  };
};

const findMealCorrections = (
  db: DrizzleSqliteDODatabase,
  aiUtteranceId: RecordId,
): MealCorrection[] =>
  db
    .select({
      type: aiUtteranceMealCorrections.correctionType,
      targetId: aiUtteranceMealCorrections.targetId,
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
    .map(({ type, targetId, name, quantity, toName }) =>
      match(type)
        .returnType<MealCorrection>()
        .with("dish_quantity", (matched) => ({
          type: matched,
          dishId: targetId,
          name,
          ...requireStored(quantity),
        }))
        .with("dish_name", (matched) => ({
          type: matched,
          dishId: targetId,
          name,
          toName: requireStored(toName),
        }))
        .with("dish_deletion", (matched) => ({ type: matched, dishId: targetId, name }))
        .with("ingredient_quantity", (matched) => ({
          type: matched,
          ingredientId: targetId,
          name,
          ...requireStored(quantity),
        }))
        .with("ingredient_deletion", (matched) => ({
          type: matched,
          ingredientId: targetId,
          name,
        }))
        .exhaustive(),
    );

const requireStored = <T>(value: T | null): T => {
  if (value === null) {
    throw new Error("食事の直し方に、直したあとの値が無い");
  }
  return value;
};
