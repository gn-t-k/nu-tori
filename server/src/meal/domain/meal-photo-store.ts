import type { RecordId } from "../../domain/record-id";

export type MealPhotoStore = {
  hasReceipt: (photoId: RecordId) => boolean;
  hasDeletion: (photoId: RecordId) => boolean;
  isKept: (photoId: RecordId) => boolean;
  insertReceipt: (photoId: RecordId, receivedAt: Date) => void;
  findMealIdOfPhoto: (photoId: RecordId) => RecordId | undefined;
  hasUnreceivedPhotos: (mealId: RecordId) => boolean;
  findLeftoverPhotoIds: () => RecordId[];
  insertFileDeletion: (photoId: RecordId, deletedAt: Date) => void;
  countReceiptsAfter: (after: Date) => number;
  findUndeclaredReceipts: () => { photoId: RecordId; receivedAt: Date }[];
  deleteReceipt: (photoId: RecordId) => void;
  findMealsAwaitingPhotos: () => { mealId: RecordId; receivedAt: Date }[];
  insertPhotoWaitExpiration: (mealId: RecordId) => void;
};
