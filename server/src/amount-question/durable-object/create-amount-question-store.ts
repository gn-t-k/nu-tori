import { and, desc, eq, lt } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../../domain/record-id";
import type { AmountQuestionStore, StoredAmountQuestion } from "../domain/amount-question-store";
import { amountQuestionTables } from "./amount-question-tables";

const {
  amountQuestions,
  amountQuestionAnswers,
  amountQuestionRememberedNotes,
  amountQuestionAsks,
  amountQuestionRememberedPortions,
} = amountQuestionTables;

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
  const detachRememberedNote = (mealId: RecordId): void => {
    db.delete(amountQuestionRememberedNotes)
      .where(eq(amountQuestionRememberedNotes.mealId, mealId))
      .run();
  };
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
    findLatestAskedAt: () =>
      db.select().from(amountQuestionAsks).orderBy(desc(amountQuestionAsks.askedAt)).limit(1).get()
        ?.askedAt,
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
        .select()
        .from(amountQuestionRememberedPortions)
        .where(eq(amountQuestionRememberedPortions.portion, portion))
        .get() !== undefined,
    insert: ({ serving, ...question }) => {
      db.insert(amountQuestions)
        .values({ ...question, ...serving })
        .run();
      db.insert(amountQuestionAsks)
        .values({ askedAt: question.askedAt })
        .onConflictDoNothing()
        .run();
    },
    saveAnswer: (mealId, answer) => {
      db.insert(amountQuestionAnswers)
        .values({ mealId, ...answer })
        .onConflictDoUpdate({ target: amountQuestionAnswers.mealId, set: answer })
        .run();
    },
    remember: ({ mealId, serving: { portion } }, personalNoteId) => {
      db.insert(amountQuestionRememberedNotes).values({ mealId, personalNoteId }).run();
      db.insert(amountQuestionRememberedPortions).values({ portion }).run();
    },
    forget: ({ mealId, serving: { portion } }) => {
      detachRememberedNote(mealId);
      db.delete(amountQuestionRememberedPortions)
        .where(eq(amountQuestionRememberedPortions.portion, portion))
        .run();
    },
    detachRememberedNote,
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
