import type { RecordId } from "../../domain/record-id";
import type { MealPhotoArchive } from "./meal-photo-archive";

export const readReceivedMealPhotos = (
  archive: MealPhotoArchive,
  photoIds: readonly RecordId[],
): Promise<ArrayBuffer[]> =>
  Promise.all(
    photoIds.map(async (photoId) => {
      const photo = await archive.read(photoId);
      if (photo === undefined) {
        throw new Error("受け取った写真が R2 に無い");
      }
      return photo;
    }),
  );
