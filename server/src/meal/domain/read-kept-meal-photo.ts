import type { RecordId } from "../../domain/record-id";
import type { MealPhotoArchive } from "./meal-photo-archive";
import type { MealPhotoStore } from "./meal-photo-store";

export const readKeptMealPhoto = async (
  store: MealPhotoStore,
  archive: MealPhotoArchive,
  photoId: RecordId,
): Promise<ArrayBuffer | undefined> => (store.isKept(photoId) ? archive.read(photoId) : undefined);
