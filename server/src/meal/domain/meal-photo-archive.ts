import type { RecordId } from "../../domain/record-id";

export type MealPhotoArchive = {
  put: (photoId: RecordId, photo: ArrayBuffer) => Promise<void>;
  read: (photoId: RecordId) => Promise<ArrayBuffer | undefined>;
  remove: (photoId: RecordId) => Promise<void>;
};
