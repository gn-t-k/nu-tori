import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { findMealsEatenOn } from "../../meal/domain/find-meals-eaten-on";
import { formatEatenAt } from "../../meal/domain/format-eaten-at";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";

export type PhotosQuery = {
  photoIds: readonly RecordId[];
  mealEatenAts: readonly string[];
};

export const maximumViewedPhotos = 4;

export const viewPhotos = async (
  stores: Pick<RecordKindStores, "meal" | "mealPhoto">,
  archive: MealPhotoArchive,
  { photoIds, mealEatenAts }: PhotosQuery,
): Promise<ArrayBuffer[]> => {
  const keptPhotoIds = [
    ...photoIds,
    ...mealEatenAts.flatMap((eatenAt) => findPhotoIdsOfMealsEatenAt(stores, eatenAt)),
  ].filter((photoId) => stores.mealPhoto.isKept(photoId));
  return readPhotos(archive, [...new Set(keptPhotoIds)].slice(0, maximumViewedPhotos));
};

export const readPhotos = async (
  archive: MealPhotoArchive,
  photoIds: readonly RecordId[],
): Promise<ArrayBuffer[]> =>
  (await Promise.all(photoIds.map((photoId) => archive.read(photoId)))).filter(
    (photo) => photo !== undefined,
  );

const findPhotoIdsOfMealsEatenAt = (
  stores: Pick<RecordKindStores, "meal">,
  eatenAt: string,
): readonly RecordId[] => {
  const day = eatenAt.slice(0, "YYYY-MM-DD".length);
  return findMealsEatenOn(stores.meal, { firstDay: day, lastDay: day })
    .filter((meal) => formatEatenAt(meal) === eatenAt)
    .flatMap(({ id }) => stores.meal.find(id)?.photoIds ?? []);
};
