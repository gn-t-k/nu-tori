import { generateRecordId } from "../../../domain/record-id";
import { putMealPhoto } from "../../../http/meal-photo-routes/testing/put-meal-photo";
import { pushSyncWrites } from "../../../http/sync-routes/testing/push-sync-writes";
import { createMealWrite } from "../../../meal/http/testing/create-meal-write";

export const recordPhotographedMeal = async (
  sessionToken: string,
  { eatenAt, sentText }: { eatenAt?: number; sentText?: { id: string; body: string } } = {},
): Promise<string> => {
  const mealId = generateRecordId();
  const photoId = generateRecordId();
  await pushSyncWrites(sessionToken, {
    writes: [
      createMealWrite({
        meal: {
          id: mealId,
          photos: [{ id: photoId }],
          ...(eatenAt === undefined ? {} : { eatenAt }),
        },
        sentText,
      }),
    ],
  });
  await putMealPhoto(sessionToken, photoId);
  return mealId;
};
