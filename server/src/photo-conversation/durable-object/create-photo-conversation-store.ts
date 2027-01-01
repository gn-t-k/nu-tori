import { asc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { PhotoConversationStore } from "../domain/photo-conversation-store";
import { photoConversationTables } from "./photo-conversation-tables";

const { unclassifiedPhotoMeals, photoConversationMeals, conversationPhotos } =
  photoConversationTables;

export const createPhotoConversationStore = (
  db: DrizzleSqliteDODatabase,
): PhotoConversationStore => ({
  insertUnclassified: (mealId) => {
    db.insert(unclassifiedPhotoMeals).values({ mealId }).run();
  },
  isUnclassified: (mealId) =>
    db
      .select()
      .from(unclassifiedPhotoMeals)
      .where(eq(unclassifiedPhotoMeals.mealId, mealId))
      .get() !== undefined,
  findUnclassifiedMealIds: () =>
    db
      .select()
      .from(unclassifiedPhotoMeals)
      .orderBy(asc(unclassifiedPhotoMeals.mealId))
      .all()
      .map(({ mealId }) => mealId),
  removeUnclassified: (mealId) => {
    db.delete(unclassifiedPhotoMeals).where(eq(unclassifiedPhotoMeals.mealId, mealId)).run();
  },
  insertMeal: ({ id, photoIds, ...meal }, classifiedAt) => {
    db.insert(photoConversationMeals)
      .values({ ...meal, mealId: id, classifiedAt })
      .run();
    photoIds.forEach((photoId, positionInMeal) => {
      db.insert(conversationPhotos).values({ id: photoId, mealId: id, positionInMeal }).run();
    });
  },
  findMealsInEatenOrder: (sentTextId) =>
    db
      .select({
        id: photoConversationMeals.mealId,
        sentTextId: photoConversationMeals.sentTextId,
        eatenAt: photoConversationMeals.eatenAt,
        eatenAtUtcOffsetSeconds: photoConversationMeals.eatenAtUtcOffsetSeconds,
        entryMethod: photoConversationMeals.entryMethod,
      })
      .from(photoConversationMeals)
      .where(eq(photoConversationMeals.sentTextId, sentTextId))
      .orderBy(asc(photoConversationMeals.eatenAt), asc(photoConversationMeals.mealId))
      .all()
      .map((meal) => ({
        ...meal,
        photoIds: db
          .select({ id: conversationPhotos.id })
          .from(conversationPhotos)
          .where(eq(conversationPhotos.mealId, meal.id))
          .orderBy(asc(conversationPhotos.positionInMeal))
          .all()
          .map(({ id }) => id),
      })),
  hasPhoto: (photoId) =>
    db
      .select({ id: conversationPhotos.id })
      .from(conversationPhotos)
      .where(eq(conversationPhotos.id, photoId))
      .get() !== undefined,
});
