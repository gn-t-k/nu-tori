import { and, desc, eq, lt } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { AmountQuestionStore, StoredAmountQuestion } from "../domain/amount-question-store";
import { amountQuestionTables } from "./amount-question-tables";

const { amountQuestions, amountQuestionAnswers, amountQuestionRememberedNotes } =
  amountQuestionTables;

export const createAmountQuestionStore = (db: DrizzleSqliteDODatabase): AmountQuestionStore => {
  const selectQuestions = () =>
    db
      .select({
        question: amountQuestions,
        answeredGrams: amountQuestionAnswers.grams,
        rememberedNoteId: amountQuestionRememberedNotes.personalNoteId,
      })
      .from(amountQuestions)
      .leftJoin(amountQuestionAnswers, eq(amountQuestionAnswers.mealId, amountQuestions.mealId))
      .leftJoin(
        amountQuestionRememberedNotes,
        eq(amountQuestionRememberedNotes.mealId, amountQuestions.mealId),
      );
  return {
    find: (mealId) => {
      const row = selectQuestions().where(eq(amountQuestions.mealId, mealId)).get();
      return row === undefined ? undefined : toStoredQuestion(row);
    },
    findLatest: (count) =>
      selectQuestions()
        .orderBy(desc(amountQuestions.askedAt))
        .limit(count)
        .all()
        .map(toStoredQuestion),
    findPreviousAnswer: ({ serving, askedAt }) =>
      db
        .select({ grams: amountQuestionAnswers.grams })
        .from(amountQuestions)
        .innerJoin(amountQuestionAnswers, eq(amountQuestionAnswers.mealId, amountQuestions.mealId))
        .where(
          and(eq(amountQuestions.portion, serving.portion), lt(amountQuestions.askedAt, askedAt)),
        )
        .orderBy(desc(amountQuestions.askedAt))
        .limit(1)
        .get()?.grams,
    hasRemembered: (portion) =>
      db
        .select({ mealId: amountQuestions.mealId })
        .from(amountQuestions)
        .innerJoin(
          amountQuestionRememberedNotes,
          eq(amountQuestionRememberedNotes.mealId, amountQuestions.mealId),
        )
        .where(eq(amountQuestions.portion, portion))
        .limit(1)
        .get() !== undefined,
    insert: ({ serving, ...question }) => {
      db.insert(amountQuestions)
        .values({ ...question, ...serving })
        .run();
    },
    saveAnswer: (mealId, answer) => {
      db.insert(amountQuestionAnswers)
        .values({ mealId, ...answer })
        .onConflictDoUpdate({ target: amountQuestionAnswers.mealId, set: answer })
        .run();
    },
    insertRememberedNote: (mealId, personalNoteId) => {
      db.insert(amountQuestionRememberedNotes).values({ mealId, personalNoteId }).run();
    },
    removeRememberedNote: (mealId) => {
      db.delete(amountQuestionRememberedNotes)
        .where(eq(amountQuestionRememberedNotes.mealId, mealId))
        .run();
    },
  };
};

const toStoredQuestion = ({
  question: { portion, servingCount, ...question },
  answeredGrams,
  rememberedNoteId,
}: {
  question: typeof amountQuestions.$inferSelect;
  answeredGrams: number | null;
  rememberedNoteId: StoredAmountQuestion["rememberedNoteId"] | null;
}): StoredAmountQuestion => ({
  ...question,
  serving: { portion, servingCount },
  answeredGrams: answeredGrams ?? undefined,
  rememberedNoteId: rememberedNoteId ?? undefined,
});
