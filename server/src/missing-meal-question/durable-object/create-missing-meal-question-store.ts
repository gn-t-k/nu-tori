import { eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { MissingMealQuestion } from "../domain/missing-meal-question";
import type { MissingMealQuestionStore } from "../domain/missing-meal-question-store";
import { missingMealQuestionTables } from "./missing-meal-question-tables";

const { missingMealQuestions, missingMealQuestionAnswers } = missingMealQuestionTables;

export const createMissingMealQuestionStore = (
  db: DrizzleSqliteDODatabase,
): MissingMealQuestionStore => {
  const selectQuestions = () =>
    db
      .select({ question: missingMealQuestions, answer: missingMealQuestionAnswers.answer })
      .from(missingMealQuestions)
      .leftJoin(
        missingMealQuestionAnswers,
        eq(missingMealQuestionAnswers.questionId, missingMealQuestions.id),
      );
  return {
    find: (id) => {
      const row = selectQuestions().where(eq(missingMealQuestions.id, id)).get();
      return row === undefined ? undefined : toQuestion(row);
    },
    findAll: () => selectQuestions().all().map(toQuestion),
    insert: (question) => {
      db.insert(missingMealQuestions).values(question).run();
    },
    saveAnswer: (questionId, answer) => {
      db.insert(missingMealQuestionAnswers)
        .values({ questionId, ...answer })
        .onConflictDoUpdate({ target: missingMealQuestionAnswers.questionId, set: answer })
        .run();
    },
    deleteAnswer: (questionId) => {
      db.delete(missingMealQuestionAnswers)
        .where(eq(missingMealQuestionAnswers.questionId, questionId))
        .run();
    },
  };
};

const toQuestion = ({
  question,
  answer,
}: {
  question: typeof missingMealQuestions.$inferSelect;
  answer: MissingMealQuestion["answer"] | null;
}): MissingMealQuestion => ({ ...question, answer: answer ?? undefined });
