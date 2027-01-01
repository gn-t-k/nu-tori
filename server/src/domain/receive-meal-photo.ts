import { findLatestValidTimeZone } from "./find-latest-valid-time-zone";
import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { scheduleMealEstimation } from "../estimation/domain/schedule-meal-estimation";
import type { MealPhotoArchive } from "../meal/domain/meal-photo-archive";
import type { MealPhotoStore } from "../meal/domain/meal-photo-store";
import type { RecordChangeWriter } from "./record-change-writer";
import type { RecordId } from "./record-id";
import type { RecordKindStores } from "./record-kind-stores";

export const receiveMealPhoto = (
  writeRecordChanges: RecordChangeWriter,
  stores: MealPhotoReceiptStores,
  archive: MealPhotoArchive,
  request: { photoId: RecordId; photo: ArrayBuffer; receivedAt: Date },
): R.ResultAsync<void, MealPhotoLimitExceededError | MealPhotoReceiptFailedError> => {
  const { photoId, receivedAt } = request;
  if (stores.mealPhoto.hasReceipt(photoId) || stores.mealPhoto.hasDeletion(photoId)) {
    return Promise.resolve(R.succeed());
  }
  if (exceedsLimit(stores.mealPhoto, photoId, receivedAt)) {
    return Promise.resolve(R.fail(new MealPhotoLimitExceededError()));
  }
  // R2 はトランザクションに入らないので、置いてから控える。置いているあいだに食事が消えたら、控えたあとに消し残しとして消す
  return R.pipe(
    R.try({
      try: () => archive.put(photoId, request.photo),
      catch: (cause) => new MealPhotoReceiptFailedError({ stage: "put_file", cause }),
    }),
    R.andThen(() =>
      R.try({
        try: () => recordReceipt(writeRecordChanges, stores, photoId, receivedAt),
        catch: (cause) => new MealPhotoReceiptFailedError({ stage: "record_receipt", cause }),
      }),
    ),
  );
};

export class MealPhotoLimitExceededError extends ErrorFactory({
  name: "MealPhotoLimitExceededError",
  message: "受け取れる写真の数の上限を超えた",
}) {}

export class MealPhotoReceiptFailedError extends ErrorFactory({
  name: "MealPhotoReceiptFailedError",
  message: "写真を受け取れなかった",
  fields: ErrorFactory.fields<{ stage: "put_file" | "record_receipt" }>(),
}) {}

type MealPhotoReceiptStores = Pick<
  RecordKindStores,
  | "estimationSchedule"
  | "latestTimeZone"
  | "meal"
  | "mealEstimationStatus"
  | "mealPhoto"
  | "photoConversation"
>;

const exceedsLimit = (store: MealPhotoStore, photoId: RecordId, receivedAt: Date): boolean => {
  const maximumReceiptsPerDay = 300;
  const maximumUndeclaredReceipts = 100;
  const dayMilliseconds = 24 * 60 * 60 * 1000;
  if (
    store.countReceiptsAfter(new Date(receivedAt.getTime() - dayMilliseconds)) >=
    maximumReceiptsPerDay
  ) {
    return true;
  }
  return (
    store.findMealIdOfPhoto(photoId) === undefined &&
    store.findUndeclaredReceipts().length >= maximumUndeclaredReceipts
  );
};

const recordReceipt = (
  writeRecordChanges: RecordChangeWriter,
  stores: MealPhotoReceiptStores,
  photoId: RecordId,
  receivedAt: Date,
): void => {
  writeRecordChanges(({ estimation }) => {
    if (stores.mealPhoto.hasReceipt(photoId)) {
      return;
    }
    stores.mealPhoto.insertReceipt(photoId, receivedAt);
    const mealId = stores.mealPhoto.findMealIdOfPhoto(photoId);
    const meal = mealId === undefined ? undefined : stores.meal.find(mealId);
    if (meal !== undefined) {
      scheduleMealEstimation(
        stores,
        estimation,
        meal,
        receivedAt,
        findLatestValidTimeZone(stores.latestTimeZone),
      );
    }
  });
};
